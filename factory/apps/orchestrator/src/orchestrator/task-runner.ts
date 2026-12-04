// One task's run (thesis 2.4.4): its workspace, its agent, what the agent ended with — questions
// for a person, a handback to another role, or work for the checks — and the steps that resume
// a task's run after a restart, a waiver or a repaired environment.
import { AgentStatus } from '../runtime/agent-values.ts';
import {
  EventType,
  PullRequestState,
  TaskState,
  WaitingReason,
  type AgentQuestion,
  type Task,
} from '../../../../packages/contracts/src/index.ts';
import type { AgentResult, Handback } from '../runtime/provider.ts';
import { listQuestions } from '../runtime/provider.ts';
import { buildBranchName, type TaskWorkspace } from '../runtime/worktrees.ts';
import { PROVIDER_LIMIT, REASON_LENGTH } from './orchestrator.constants.ts';
import { OrchestratorPart, type StepRun, type TaskRunRef } from './orchestrator-part.ts';
import { TransitionType } from '../domain/transition-input.ts';
import { readInTestMode } from './test-mode.ts';
import { renumberTakenIds } from './renumber-backlog.ts';
import { listUpstreamDesigns, type DesignSource } from './upstream-designs.ts';
import type { AgentRunSpec } from './agent-runs.ts';

/** Statuses after which the agent's result is kept as the task's latest result. */
const KEPT_STATUSES: ReadonlySet<AgentResult['status']> = new Set([
  AgentStatus.Completed,
  AgentStatus.NeedsInput,
]);
const HANDBACK_QUESTION_ID = 'H-1';

/** What δ is told when the agent finished: its status, and why when it did not complete. */
function describeAgentEnd(result: AgentResult): { status: AgentResult['status']; reason?: string } {
  if (result.status === AgentStatus.Failed)
    return {
      status: AgentStatus.Failed,
      reason: `the agent stopped: ${result.summary || 'no summary'}`.slice(0, REASON_LENGTH),
    };
  if (result.status === AgentStatus.NeedsInput)
    return { status: AgentStatus.Failed, reason: 'the agent asked without questions' };
  return { status: result.status };
}

const describeError = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

export class TaskRunner extends OrchestratorPart {
  async executeTask(queued: Task): Promise<void> {
    const controller = new AbortController();
    const started = this.kernel.apply(queued, { type: TransitionType.RunStarted }, 'run started');
    // Run ids never repeat: a resumed or reopened task gets the next number (thesis 3.4).
    const runId = `R-${started.id}-${this.store.ownRunCount(started.id) + 1}`;
    this.kernel.active.set(started.id, { runId, controller, role: started.role });
    this.parts.scheduler.noteRunStarted();
    try {
      await this.runTask(started, { runId, controller });
    } finally {
      // The task stays active through validation, review and testing: a human stop also cancels them.
      this.kernel.active.delete(started.id);
      this.kernel.wakeRoleWaiters();
      this.pipeline.scheduleTasks();
    }
  }

  private async runTask(
    task: Task,
    run: { readonly runId: string; readonly controller: AbortController }
  ): Promise<void> {
    const workspace = this.prepareWorkspace(task);
    if (workspace === undefined) return;
    const { result, failure } = await this.parts.agentRuns.runAgent({
      task,
      role: task.role,
      runId: run.runId,
      controller: run.controller,
      ...this.describeAgentInput(task, workspace),
      workspace,
    });
    const current = this.kernel.requireTask(task.id);
    if (current.state !== TaskState.InProgress) return; // stopped or corrected meanwhile
    if (this.isPausedOnProviderLimit(current, { result, failure })) return;
    if (!result) {
      this.kernel.apply(
        current,
        {
          type: TransitionType.AgentFinished,
          status: AgentStatus.Failed,
          reason: failure ?? 'agent failed',
        },
        'agent'
      );
      return;
    }
    const settled = this.renumberBacklog(current, result);
    if (workspace)
      this.parts.integration.commitRun(current, { workspace, runId: run.runId, result: settled });
    await this.handleResult(current, {
      runId: run.runId,
      result: settled,
      signal: run.controller.signal,
      workspace,
    });
  }

  /**
   * What the agent reads: its context and material. A frontend task whose backend is not done
   * runs on contract mocks (test mode, FE-DATA-07).
   */
  private describeAgentInput(
    task: Task,
    workspace: TaskWorkspace | null
  ): Pick<AgentRunSpec, 'context' | 'extra'> {
    const related = this.kernel.findRelatedTasks(task);
    const feedback =
      [this.store.readFeedback(task.id), workspace?.note].filter(Boolean).join('\n\n') || null;
    const read = readInTestMode(task, this.store.listTasks(this.deps.projectId));
    return {
      context: this.deps.contextBuilder.build(read.task, related, {
        artifacts: this.store.listCurrentArtifacts(),
        designs: listUpstreamDesigns(task, this.describeDesignSource()),
      }),
      extra: {
        feedback,
        related,
        upstream: this.parts.backlog.readUpstream(),
        decisions: this.store.listDecisions(),
        ...(workspace ? { workspaceRoot: workspace.root } : {}),
        ...(read.testMode ? { testMode: read.testMode } : {}),
      },
    };
  }

  private describeDesignSource(): DesignSource {
    return {
      tasks: this.store.listTasks(this.deps.projectId),
      findLatestResult: id => this.store.findLatestResult(id),
    };
  }

  /**
   * Proposed backlog items whose ids existing tasks have are renumbered here, with every reference
   * to them, so a mechanical clash never costs an attempt of the agent (run-9, P-02: $2.57).
   */
  private renumberBacklog(task: Task, result: AgentResult): AgentResult {
    if (!result.backlog?.length) return result;
    const existing = new Set(this.store.listTasks(this.deps.projectId).map(other => other.id));
    const { items, moved } = renumberTakenIds(result.backlog, existing);
    if (!moved.size) return result;
    this.kernel.publish(EventType.TaskUpdated, task, {
      change: 'backlog ids renumbered',
      moved: Object.fromEntries(moved),
    });
    return { ...result, backlog: items };
  }

  /** The task's worktree and branch; undefined when it could not be prepared (the task fails). */
  private prepareWorkspace(task: Task): TaskWorkspace | null | undefined {
    try {
      const workspace = this.deps.worktrees?.prepare(task) ?? null;
      if (workspace)
        this.parts.integration.savePullRequest(task.id, {
          ...(task.pr ?? { state: PullRequestState.Local }),
          branch: workspace.branch,
        });
      return workspace;
    } catch (error) {
      const reason = `could not prepare the task's worktree: ${describeError(error)}`;
      this.kernel.apply(
        task,
        { type: TransitionType.AgentFinished, status: AgentStatus.Failed, reason },
        'agent'
      );
      return undefined;
    }
  }

  /**
   * The provider refused the run (subscription or rate limit, run-3 case 36): not the agent's
   * attempt. The task goes back to its queue unchanged and the Factory pauses for everyone.
   */
  private isPausedOnProviderLimit(
    task: Task,
    outcome: { readonly result: AgentResult | null; readonly failure: string | null }
  ): boolean {
    const { result, failure } = outcome;
    const refusal =
      failure ?? (result && result.status !== AgentStatus.Completed ? (result.summary ?? '') : '');
    if (!refusal || !PROVIDER_LIMIT.test(refusal)) return false;
    this.parts.scheduler.pauseForProviderLimit(task, refusal);
    return true;
  }

  /** What the agent ended with: questions for a person, a handback, or work for the checks. */
  private async handleResult(task: Task, run: StepRun): Promise<void> {
    const { result } = run;
    if (KEPT_STATUSES.has(result.status)) this.store.saveResult(result);
    // An agent that stops with questions (whatever status it reports) waits for the person's answers.
    const questions = result.status === AgentStatus.Completed ? [] : listQuestions(result);
    if (questions.length) return this.askPerson(task, { result, questions });
    const handback = result.handback?.[0] ?? null;
    if (handback && result.status !== AgentStatus.Completed)
      return this.handBack(task, { result, handback });
    const afterAgent = this.kernel.apply(
      this.kernel.requireTask(task.id),
      { type: TransitionType.AgentFinished, ...describeAgentEnd(result) },
      'agent'
    );
    if (afterAgent.state === TaskState.Validating)
      await this.parts.validation.validateRun(afterAgent, run);
  }

  private askPerson(
    task: Task,
    asked: { readonly result: AgentResult; readonly questions: AgentQuestion[] }
  ): void {
    if (!KEPT_STATUSES.has(asked.result.status)) this.store.saveResult(asked.result);
    const asking: Task = { ...task, waitingFor: WaitingReason.Answers, questions: asked.questions };
    this.store.saveTask(asking);
    this.kernel.apply(
      asking,
      { type: TransitionType.AgentFinished, status: AgentStatus.NeedsInput },
      'agent'
    );
  }

  /** Another role acts first; when none can (not enabled, or it keeps coming back) the person decides. */
  private handBack(
    task: Task,
    ended: { readonly result: AgentResult; readonly handback: Handback }
  ): void {
    const { handback } = ended;
    const canTake = Boolean(this.deps.quality[handback.to]);
    if (canTake && task.attempt <= this.kernel.getTransitionPolicy(task.role).maxAutoRework)
      return this.parts.backlog.routeHandback(task, handback);
    const counted: Task = { ...task, handbacks: (task.handbacks ?? 0) + 1 };
    this.store.saveTask(counted);
    this.askPerson(counted, {
      result: ended.result,
      questions: [
        {
          id: HANDBACK_QUESTION_ID,
          text: `${task.role} cannot go on and hands this to ${handback.to}: ${handback.reason} What should it do?`,
          options: [
            'I fixed it: try again',
            `Work around it: keep within the ${task.role}'s files`,
          ],
        },
      ],
    });
  }

  /** The same work reviewed again, after the reviewer's output was invalid. */
  async resumeReview(task: Task, result: AgentResult): Promise<void> {
    await this.resumeStep(task, result.runId, run =>
      this.parts.reviews.reviewTask(task, { ...run, result })
    );
  }

  /** QA verification again for a task that stopped because the product did not run. */
  async resumeTesting(task: Task, runId: string): Promise<void> {
    await this.resumeStep(task, runId, run => this.parts.testing.testTask(task, run));
  }

  /** After a waiver decision: the same result, the gates again, then the usual way on. */
  async resumeValidation(task: Task, result: AgentResult): Promise<void> {
    await this.resumeStep(task, result.runId, run =>
      this.parts.validation.validateRun(task, { ...run, result })
    );
  }

  /** Runs a step of a task's run again as its active run, in the task's worktree. */
  private async resumeStep(
    task: Task,
    runId: string,
    step: (run: TaskRunRef) => Promise<void>
  ): Promise<void> {
    const controller = new AbortController();
    // A resumed step (validation, testing) is the Factory's work; an agent in it claims its role.
    this.kernel.active.set(task.id, { runId, controller, role: null });
    this.parts.scheduler.noteRunStarted();
    try {
      await step({ runId, signal: controller.signal, workspace: this.findWorkspace(task) });
    } finally {
      this.kernel.active.delete(task.id);
      this.kernel.wakeRoleWaiters();
      this.pipeline.scheduleTasks();
    }
  }

  private findWorkspace(task: Task): TaskWorkspace | null {
    const worktrees = this.deps.worktrees;
    return worktrees
      ? {
          root: worktrees.findWorktreePath(task),
          branch: buildBranchName(task),
          base: null,
          note: null,
        }
      : null;
  }
}
