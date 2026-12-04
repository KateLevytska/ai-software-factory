// Approved work goes into main (thesis 3.2). When main changed meanwhile and the same lines conflict,
// the owners of the conflicted files resolve them in merge runs (run-4, case 20): a sub-run of the
// task, not an attempt, and the work stays on its branch.
import {
  RunPurpose,
  TaskState,
  type AgentRole,
  type Task,
} from '../../../../packages/contracts/src/index.ts';
import { EnvironmentPhase, TransitionType } from '../domain/transition-input.ts';
import {
  describeConflict,
  describeMergedFailure,
  type TaskWorkspace,
} from '../runtime/worktrees.ts';
import { resolveConflicts } from './conflict-resolution.ts';
import { describeFailures } from './quality-gates.ts';
import { GateKind } from '../quality/gate-config.ts';
import { OrchestratorPart } from './orchestrator-part.ts';
import type { MergeOutcome } from './repository-integration.ts';

/** The run whose work is merged: its id, its worktree and the signal that cancels the task. */
export interface MergeSpec {
  readonly runId: string;
  readonly workspace: TaskWorkspace | null;
  readonly signal: AbortSignal;
}

export class MergeStep extends OrchestratorPart {
  /** Merges the task's branch into main; a conflict is resolved on the branch first, then merged again. */
  async mergeWork(task: Task, spec: MergeSpec): Promise<MergeOutcome> {
    const first = await this.parts.integration.mergeTask(task, spec.runId);
    const { worktrees, layerOwners } = this.deps;
    const { workspace } = spec;
    if (first.ok || !first.conflicts?.length || !workspace || !worktrees) return first;
    const resolved = await resolveConflicts(
      workspace,
      `${task.id}: merge main into the branch (${spec.runId})`,
      {
        worktrees,
        layerOwners: layerOwners ?? {},
        resolve: (role, files) =>
          this.runResolver(task, {
            ...spec,
            workspace,
            role,
            feedback: describeConflict(files, 'main'),
          }),
        check: roles => this.checkMergedBranch(task, { ...spec, workspace }, roles),
        repair: (role, failure) =>
          this.runResolver(task, {
            ...spec,
            workspace,
            role,
            feedback: describeMergedFailure(failure, 'main'),
          }),
      }
    );
    if (!resolved.ok)
      return resolved.files
        ? { ok: false, reason: resolved.reason, conflicts: resolved.files }
        : resolved;
    return this.parts.integration.mergeTask(task, spec.runId);
  }

  /**
   * A merge that still fails. A conflict the owner could not resolve goes back to the executor as
   * feedback; any other failure (untracked files in main, a lock) is the Factory's: the task stops
   * without spending an attempt and merges again after the repair (run-4, case 6).
   */
  failMerge(task: Task, failed: Extract<MergeOutcome, { ok: false }>, runId: string): void {
    const current = this.kernel.requireTask(task.id);
    if (!failed.conflicts?.length) {
      this.kernel.apply(
        current,
        {
          type: TransitionType.EnvironmentFailed,
          phase: EnvironmentPhase.Merge,
          reason: `${failed.reason} (${runId}); repair main, then Resume: the gates and the merge run again, no agent`,
        },
        'factory: merge'
      );
      return;
    }
    const input =
      current.state === TaskState.Review
        ? { type: TransitionType.ReviewResult as const, approved: false, reason: failed.reason }
        : { type: TransitionType.QualityResult as const, passed: false, reason: failed.reason };
    const next = this.kernel.apply(
      current,
      input,
      current.state === TaskState.Review ? 'review' : 'quality'
    );
    if (next.state === TaskState.Rework) this.store.saveFeedback(task.id, failed.reason);
  }

  /**
   * The owners' command gates (build, lint, format, conventions, unit tests) on the merged branch;
   * the suites and traces belong to the task's own verification. Why they fail, or null.
   */
  private async checkMergedBranch(
    task: Task,
    spec: MergeSpec & { readonly workspace: TaskWorkspace },
    roles: readonly AgentRole[]
  ): Promise<string | null> {
    const result = this.store.findLatestResult(task.id);
    if (!result) return null;
    const failures: string[] = [];
    for (const role of roles) {
      const report = await this.parts.gates.evaluate(
        {
          role,
          request: {
            task: { ...task, role },
            runId: `${spec.runId}-merge-check`,
            result,
            gateKinds: [GateKind.Command],
          },
          signal: spec.signal,
          workspace: spec.workspace,
        },
        this.parts.backlog.readUpstream()
      );
      if (!report.passed) failures.push(describeFailures(report));
    }
    return failures.length ? failures.join('\n') : null;
  }

  /** The owner edits the markers away, or fixes what fails on the merged branch, in the task's worktree. */
  private async runResolver(
    task: Task,
    resolver: MergeSpec & {
      readonly workspace: TaskWorkspace;
      readonly role: AgentRole;
      readonly feedback: string;
    }
  ): Promise<void> {
    const runId = this.kernel.allocateRunId(`${resolver.runId}-merge`);
    const owner: Task = { ...task, role: resolver.role };
    const context = this.deps.contextBuilder.build(owner, [], {
      artifacts: this.store.listCurrentArtifacts(),
    });
    await this.runAsSubRun({ taskId: task.id, runId, signal: resolver.signal }, controller =>
      this.parts.agentRuns.runAgent({
        task: owner,
        role: resolver.role,
        runId,
        context,
        controller,
        extra: {
          feedback: resolver.feedback,
          related: [],
          upstream: this.parts.backlog.readUpstream(),
          decisions: this.store.listDecisions(),
          workspaceRoot: resolver.workspace.root,
        },
        workspace: resolver.workspace,
        purpose: RunPurpose.Merge,
      })
    );
  }
}
