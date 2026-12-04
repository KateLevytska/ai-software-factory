// The product repository around a task (thesis 3.2): a commit per run on the task's branch, the
// merge into main, the API types generated from the contract in main, and the pull request.
import {
  EventType,
  PullRequestState,
  RepoAction,
  type Task,
  type TaskPullRequest,
} from '../../../../packages/contracts/src/index.ts';
import type { GateCheck } from '../quality/quality-service.ts';
import { buildPullRequestBody } from '../reports/pull-request-body.ts';
import type { AgentResult } from '../runtime/provider.ts';
import { buildBranchName, type TaskWorkspace } from '../runtime/worktrees.ts';
import { OrchestratorPart } from './orchestrator-part.ts';

/** How much of a run's summary a commit message keeps. */
const SUMMARY_LENGTH = 2000;

/** A merge that worked, or why it did not. */
export type MergeOutcome =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: string; readonly conflicts?: readonly string[] };

/** Where a repository step belongs: its task and run (none for steps at start). */
interface StepOrigin {
  readonly taskId: string | null;
  readonly runId: string | null;
}

const describeError = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

export class RepositoryIntegration extends OrchestratorPart {
  /** Commits a run's work on the task's branch and remembers the branch's head. */
  commitRun(
    task: Task,
    run: { readonly workspace: TaskWorkspace; readonly runId: string; readonly result: AgentResult }
  ): void {
    const origin = { taskId: task.id, runId: run.runId };
    try {
      const summary = (run.result.summary ?? '').slice(0, SUMMARY_LENGTH);
      const message = `${task.id}: ${task.title}\n\n${summary}\n\nTask: ${task.id}\nRun: ${run.runId}`;
      const head = this.deps.worktrees?.commit(run.workspace.root, message) ?? null;
      const pr = this.kernel.requireTask(task.id).pr ?? { state: PullRequestState.Local };
      this.savePullRequest(task.id, {
        ...pr,
        branch: run.workspace.branch,
        ...(head ? { head } : {}),
      });
      this.publishStep(origin, { action: RepoAction.Commit, branch: run.workspace.branch, head });
    } catch (error) {
      this.publishStep(origin, { action: RepoAction.Commit, error: describeError(error) });
    }
  }

  /** Merges the task's branch into main; the running product and the pull request follow. */
  async mergeTask(task: Task, runId: string): Promise<MergeOutcome> {
    const { worktrees, product } = this.deps;
    if (!worktrees) return { ok: true };
    const origin = { taskId: task.id, runId };
    const branch = buildBranchName(task);
    const merged = await worktrees.merge(branch, `Merge ${task.id}: ${task.title} (${runId})`);
    if (!merged.ok) {
      this.publishStep(origin, { action: RepoAction.Merge, branch, error: merged.reason });
      return {
        ok: false,
        reason: `${merged.reason}: merge main into your work and resolve the conflict`,
        ...(merged.conflicts ? { conflicts: merged.conflicts } : {}),
      };
    }
    this.publishStep(origin, {
      action: RepoAction.Merge,
      branch,
      head: merged.head,
      layers: merged.layers,
    });
    await this.markMerged(task);
    await this.refreshApiTypes(origin);
    await this.refreshProductVariables(origin);
    if (product && merged.layers.length) await product.merged(merged.layers, merged.files);
    return { ok: true };
  }

  private async markMerged(task: Task): Promise<void> {
    const pr = this.kernel.requireTask(task.id).pr;
    if (pr && this.deps.pullRequests)
      this.savePullRequest(task.id, await this.deps.pullRequests.recordMerge(pr));
  }

  /** After a merge (and at start): a new or changed contract gets its generated types in main. */
  async refreshApiTypes(origin: StepOrigin = { taskId: null, runId: null }): Promise<void> {
    const outcome = await this.deps.apiTypes
      ?.refresh()
      .catch((error: unknown) => ({ error: describeError(error) }));
    if (!outcome) return;
    const detail =
      'error' in outcome ? { error: outcome.error } : { file: outcome.file, head: outcome.head };
    this.publishStep(origin, { action: RepoAction.Generate, ...detail });
  }

  /** After a merge (and at start): the generated files follow product.variables.yaml in main. */
  async refreshProductVariables(origin: StepOrigin = { taskId: null, runId: null }): Promise<void> {
    const outcome = await this.deps.productVariables?.refresh();
    if (!outcome) return;
    const detail =
      'error' in outcome
        ? { error: outcome.error }
        : { file: outcome.files.join(', '), head: outcome.head };
    this.publishStep(origin, { action: RepoAction.Generate, ...detail });
  }

  /** Opens or updates the task's pull request with what its checks found. */
  async publishPullRequest(task: Task, runId: string, checks: readonly GateCheck[]): Promise<void> {
    const host = this.deps.pullRequests;
    const pr = this.kernel.requireTask(task.id).pr;
    if (!host || !pr) return;
    const run = this.store.run(runId);
    const body = buildPullRequestBody({ task, ...(run ? { run } : {}), checks });
    const published = await host.publish(this.isReopenable(pr), `${task.id} · ${task.title}`, body);
    this.savePullRequest(task.id, published);
    this.publishStep(
      { taskId: task.id, runId },
      {
        action: RepoAction.PullRequest,
        state: published.state,
        url: published.url ?? null,
        number: published.number ?? null,
      }
    );
  }

  /** A branch merged before (a rework after QA or a reopening) gets a new pull request. */
  private isReopenable(pr: TaskPullRequest): TaskPullRequest {
    if (pr.state !== PullRequestState.Merged) return pr;
    return {
      branch: pr.branch,
      state: PullRequestState.Local,
      ...(pr.head ? { head: pr.head } : {}),
    };
  }

  /** Comments on the task's pull request, when it has one. */
  async commentOnPullRequest(task: Task, body: string): Promise<void> {
    const pr = this.kernel.requireTask(task.id).pr;
    if (pr && this.deps.pullRequests) await this.deps.pullRequests.comment(pr, body);
  }

  savePullRequest(taskId: string, pr: TaskPullRequest): void {
    this.store.saveTask({ ...this.kernel.requireTask(taskId), pr });
  }

  private publishStep(origin: StepOrigin, data: Record<string, unknown>): void {
    this.kernel.publishEvent({ type: EventType.RepoChanged, ...origin, data });
  }
}
