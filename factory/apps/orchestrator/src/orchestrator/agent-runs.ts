// One agent run of any role (thesis 2.4.4, 2.6.1): the run record, its progress as events, its
// cost ceiling, and what it changed in the repository.
import { randomUUID } from 'node:crypto';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  Effort,
  AgentRole,
  EventType,
  RunStatus,
  type Run,
  type Task,
  type AgentPromptTexts,
  RunPurpose,
  TaskState,
  isLabId,
} from '../../../../packages/contracts/src/index.ts';
import type { AgentContext } from '../context/context-builder.ts';
import { computeEffort, type EffortInput } from '../domain/effort.ts';
import { AbortedError, isAbort } from '../runtime/fake-provider.ts';
import { addUsage, computeCostUsd, ZERO_USAGE } from '../runtime/pricing.ts';
import {
  normalizePaths,
  listQuestions,
  type AgentProgress,
  type AgentResult,
  type AgentRunRequest,
} from '../runtime/provider.ts';
import type { TaskWorkspace } from '../runtime/worktrees.ts';
import { OrchestratorPart } from './orchestrator-part.ts';
import { HumanAbort, PROVIDER_OVERLOADED } from './orchestrator.constants.ts';
import { ProgressType, AgentStatus } from '../runtime/agent-values.ts';

/** Precision of a run's cost in USD: 4 digits. */
const COST_PRECISION = 10_000;
/** Runs whose session a rework may continue: they ended, by themselves or by the agent's failure. */
const RESUMABLE_STATUSES: ReadonlySet<RunStatus> = new Set([RunStatus.Succeeded, RunStatus.Failed]);
/**
 * Runs that continue the role's last session of the task: a rework, and a review or QA that comes
 * back to the same task (run-6: QA from scratch on every return was 64 % of QA's cost in run-5).
 */
const RESUMED_PURPOSES: ReadonlySet<RunPurpose> = new Set([
  RunPurpose.Task,
  RunPurpose.Review,
  RunPurpose.Qa,
  RunPurpose.QaReview,
]);
/**
 * How long a finished session is worth going on with. The provider keeps a session's context
 * cached for about an hour; after that a continued session writes its whole history to the cache
 * again at the full price (run-12: QA sessions of 275 000 tokens and frontend ones of 541 000 that
 * came back after an hour, $47 of rewriting), and a new session with the feedback is cheaper.
 */
const SESSION_CACHE = { minutes: 55, msPerMinute: 60_000 } as const;
const SESSION_CACHE_MS = SESSION_CACHE.minutes * SESSION_CACHE.msPerMinute;

/**
 * Whether the run's session is still worth continuing at `now`. A run that ended on its own and
 * long ago is not; one a restart or a limit cut off keeps its session, because the work it had
 * read and not yet written exists nowhere else (run-11).
 */
export function isSessionWorthContinuing(
  previous: Pick<Run, 'status' | 'endedAt'>,
  now: number
): boolean {
  if (previous.status !== RunStatus.Succeeded || !previous.endedAt) return true;
  return now - Date.parse(previous.endedAt) < SESSION_CACHE_MS;
}

/** Why a person's decision ended a run. */
const STOPPED_BY_HUMAN: ReadonlySet<string> = new Set(Object.values(HumanAbort));
/** Folders of a repository that are never product code. */
const HIDDEN_FOLDER = /^\./;
const DEPENDENCIES_FOLDER = 'node_modules';

/** What one run is asked to do. */
export interface AgentRunSpec {
  readonly task: Task;
  readonly role: AgentRole;
  readonly runId: string;
  readonly context: AgentContext;
  readonly controller: AbortController;
  readonly extra: Pick<
    AgentRunRequest,
    | 'feedback'
    | 'related'
    | 'upstream'
    | 'reviewOf'
    | 'decisions'
    | 'workspaceRoot'
    | 'testMode'
    | 'designAudit'
  >;
  readonly workspace: TaskWorkspace | null;
  readonly purpose?: Run['purpose'];
  /** A prompt the person edited (Agent lab): the agent gets it in a fresh session. */
  readonly prompt?: AgentPromptTexts;
  /** A model the person chose for this step (Agent lab); absent: the role's. */
  readonly model?: string;
}

/** What a run ended with: the agent's result, or why there is none. */
export interface AgentRunOutcome {
  readonly result: AgentResult | null;
  readonly failure: string | null;
}

/** A re-review's effort step below its role's level. */
const FOLLOW_UP_STEP = -1;

/** The executor thinks harder for a high-priority task and after each rework; a person may fix it. */
const describeOwnShift = (task: Task): Partial<EffortInput> => ({
  priority: task.priority,
  reworks: task.reworks ?? 0,
  ...(task.effort ? { override: task.effort } : {}),
});

/**
 * QA, reviews and merges keep their role's level whatever the task's priority and reworks (run-6:
 * reviews of high-priority tasks ran at xhigh, a third of the cost); a re-review, which checks only
 * the fixes of its own findings, one step below.
 */
const describeVerifierShift = (spec: Omit<AgentRunSpec, 'controller'>): Partial<EffortInput> =>
  spec.extra.reviewOf?.previous ? { reworks: FOLLOW_UP_STEP } : {};

/** Purposes whose runs verify a task of one layer: QA and the review of its tests. */
const VERIFYING: ReadonlySet<RunPurpose> = new Set([RunPurpose.Qa, RunPurpose.QaReview]);

/**
 * The lane of a run's slot: a verification takes the lane of the layer it verifies (the QA task's
 * kind: `User journey` for frontend, `API acceptance suite` for backend), so one QA agent per layer
 * works at once; every other run has its role's only lane.
 */
const chooseLane = (spec: AgentRunSpec): string | null =>
  spec.purpose && VERIFYING.has(spec.purpose) ? spec.task.kind : null;

/** Runs that check work: a person who closed or stopped the task meanwhile leaves them nothing to check. */
const CHECKING: ReadonlySet<RunPurpose> = new Set([
  RunPurpose.Review,
  RunPurpose.Qa,
  RunPurpose.QaReview,
  RunPurpose.DesignReview,
]);
/** States a person's decision leaves a task in when it ends the work at hand (accept, stop). */
const ENDED_STATES: ReadonlySet<TaskState> = new Set([TaskState.Done, TaskState.Blocked]);

/** Top-level folders of the product repository (frontend, backend, qa, docs, …), for path normalisation. */
function listTopLevelFolders(root: string): string[] {
  try {
    return readdirSync(root, { withFileTypes: true })
      .filter(
        entry =>
          entry.isDirectory() &&
          !HIDDEN_FOLDER.test(entry.name) &&
          entry.name !== DEPENDENCIES_FOLDER
      )
      .map(entry => entry.name);
  } catch {
    return [];
  }
}

/** The run record while it goes on: every change is saved and published. */
class RunRecorder {
  private run: Run;
  private readonly part: AgentRuns;

  constructor(run: Run, part: AgentRuns) {
    this.run = run;
    this.part = part;
  }

  get current(): Run {
    return this.run;
  }

  update(change: Partial<Run>, live: boolean | null): void {
    this.run = { ...this.run, ...change };
    this.part.saveRun(this.run);
    if (live !== null) this.part.publishUsage(this.run, live);
  }
}

export class AgentRuns extends OrchestratorPart {
  /** One agent run of any role: run record, progress events, cost ceiling (thesis 2.4.4, 2.6.1). */
  async runAgent(spec: AgentRunSpec): Promise<AgentRunOutcome> {
    await this.claimSlotWhileRunning(spec);
    try {
      const ended = this.findEndedByPerson(spec);
      if (ended) return { result: null, failure: ended };
      const recorder = new RunRecorder(this.startRun(spec), this);
      const outcome = await this.callSafely(spec, recorder);
      const result = this.normalize(outcome.result, spec.workspace);
      this.finishRun(recorder, { result, failure: outcome.failure }, spec);
      return { result, failure: outcome.failure };
    } finally {
      this.kernel.releaseRole(spec.task.id);
      this.pipeline.scheduleTasks();
    }
  }

  /**
   * Why a checking run does not start: the person accepted or stopped the task while it waited for
   * its slot or between attempts (run-11: eleven QA and design review runs started for tasks accepted
   * a second before, their results thrown away). Null when it goes on.
   */
  private findEndedByPerson(spec: AgentRunSpec): string | null {
    if (isLabId(spec.task.id) || !spec.purpose || !CHECKING.has(spec.purpose)) return null;
    const state = this.store.findTask(spec.task.id)?.state;
    return state && ENDED_STATES.has(state) ? `${HumanAbort.Stopped}: the task is ${state}` : null;
  }

  /**
   * Takes the role's slot for the run, and only while the Factory runs. An agent holds its role's
   * slot only while it works (run-3, case 63): review, QA and the Factory's own gates leave the
   * executor free for its next task. A pause that came while the run waited for the slot holds it
   * again (run-6: queued QA runs kept starting one after another after a pause, so a restart waited
   * for the whole queue). The Agent lab runs its experiments by hand, whether the Factory runs or not.
   */
  private async claimSlotWhileRunning(spec: AgentRunSpec): Promise<void> {
    const { signal } = spec.controller;
    const slot = { role: spec.role, lane: chooseLane(spec) };
    if (isLabId(spec.task.id)) return this.kernel.claimRole(spec.task.id, slot, signal);
    for (;;) {
      await this.parts.scheduler.waitForStart(spec.task.id, signal);
      await this.kernel.claimRole(spec.task.id, slot, signal);
      if (this.parts.scheduler.isRunning || signal.aborted) return;
      this.kernel.releaseRole(spec.task.id);
    }
  }

  /** The agent's result, or why a cancelled run has none. */
  private async callSafely(spec: AgentRunSpec, recorder: RunRecorder): Promise<AgentRunOutcome> {
    try {
      return { result: await this.callUntilServed(spec, recorder), failure: null };
    } catch (error) {
      if (!isAbort(error)) throw error;
      return { result: null, failure: String(spec.controller.signal.reason ?? 'aborted') };
    }
  }

  /**
   * The agent's result, served even when the provider was overloaded (HTTP 529: tried again after
   * each pause, run-8 G12) or the agent ran out of turns before its result (its session goes on
   * once, with its work so far, instead of a whole new attempt: run-8 G10, $6.96 on Q-01, Q-03).
   */
  private async callUntilServed(spec: AgentRunSpec, recorder: RunRecorder): Promise<AgentResult> {
    let result = await this.callProvider(spec, recorder);
    for (const pause of this.deps.policy.overloadRetryDelaysMs ?? []) {
      if (!isOverloaded(result)) break;
      this.noteRestart(
        recorder,
        `the agent provider is overloaded: the run starts again in ${Math.round(pause / MS_PER_SECOND)} s`
      );
      await pauseUnlessCancelled(pause, spec.controller.signal);
      result = await this.callAgain(spec, recorder, {});
    }
    if (!isOutOfTurns(result)) return result;
    this.noteRestart(
      recorder,
      'the agent ran out of turns before its result: its session goes on once'
    );
    const goOn = { ...spec, extra: { ...spec.extra, feedback: CONTINUE_AFTER_TURNS } };
    return this.callAgain(goOn, recorder, { resumedFrom: recorder.current.sessionId });
  }

  /** The same run once more, in a new session; what the run used before still counts. */
  private async callAgain(
    spec: AgentRunSpec,
    recorder: RunRecorder,
    change: Pick<Run, 'resumedFrom'>
  ): Promise<AgentResult> {
    const before = recorder.current;
    recorder.update(
      { ...change, sessionId: randomUUID(), usage: ZERO_USAGE, costUsd: 0, turns: 0 },
      null
    );
    const result = await this.callProvider(spec, recorder);
    const after = recorder.current;
    recorder.update(
      {
        usage: addUsage(before.usage, after.usage),
        costUsd: before.costUsd + after.costUsd,
        turns: before.turns + after.turns,
      },
      false
    );
    return result;
  }

  private noteRestart(recorder: RunRecorder, change: string): void {
    this.publishRunEvent(recorder.current, EventType.TaskUpdated, { change });
  }

  saveRun(run: Run): void {
    this.store.saveRun(run);
  }

  publishUsage(run: Run, live: boolean): void {
    this.kernel.publishEvent({
      type: EventType.RunUsage,
      taskId: run.taskId,
      runId: run.id,
      data: { usage: run.usage, turns: run.turns, costUsd: run.costUsd, live },
    });
  }

  /** The run's model: its role's, and for a re-review (only earlier findings) its reReviewModel. */
  private chooseModel(spec: AgentRunSpec): string {
    if (spec.model) return spec.model;
    const { provider } = this.deps;
    const reReview = Boolean(spec.extra.reviewOf?.previous);
    return provider.chooseModel?.(spec.role, spec.purpose, reReview) ?? provider.model;
  }

  private startRun(spec: AgentRunSpec): Run {
    const { provider } = this.deps;
    const model = this.chooseModel(spec);
    const effort = this.chooseEffort(spec);
    const revision = this.readRevision(spec.workspace);
    this.kernel.registerRun(spec.runId, spec.role);
    const resumed = this.findResumableSession(spec, model);
    const baseline = this.readSessionTotals(resumed.resumedFrom);
    const run: Run = {
      id: spec.runId,
      taskId: spec.task.id,
      attempt: spec.task.attempt,
      role: spec.role,
      provider: provider.kind,
      model,
      effort,
      status: RunStatus.Running,
      startedAt: new Date().toISOString(),
      endedAt: null,
      usage: ZERO_USAGE,
      costUsd: 0,
      turns: 0,
      purpose: spec.purpose ?? RunPurpose.Task,
      skills: spec.context.skills,
      contextTokens: spec.context.totalTokens,
      revision,
      changes: null,
      sessionId: randomUUID(),
      ...resumed,
      sessionUsage: baseline?.usage ?? ZERO_USAGE,
      sessionCostUsd: baseline?.costUsd ?? 0,
    };
    this.store.saveRun(run);
    this.publishRunEvent(run, EventType.RunStarted, {
      attempt: run.attempt,
      role: run.role,
      purpose: run.purpose,
      model,
      effort,
      provider: provider.kind,
      revision,
      branch: spec.workspace?.branch ?? null,
    });
    const { skills, totalTokens } = spec.context;
    // Inline projections are prompt material, not event metadata.
    const sources = spec.context.sources.map(({ content: _content, ...source }) => source);
    this.publishRunEvent(run, EventType.RunContextBuilt, { skills, sources, totalTokens });
    return run;
  }

  /**
   * Effort (case 3): the role's base, shifted by the task's priority and raised by its content
   * reworks; a level the person fixed applies to the task's own runs.
   */
  private chooseEffort(spec: Omit<AgentRunSpec, 'controller'>): Effort {
    const stored = this.store.findTask(spec.task.id) ?? spec.task;
    const isOwnRun = (spec.purpose ?? RunPurpose.Task) === RunPurpose.Task;
    return computeEffort({
      base: this.deps.provider.chooseEffort?.(spec.role) ?? Effort.Medium,
      ...(isOwnRun ? describeOwnShift(stored) : describeVerifierShift(spec)),
    });
  }

  private readRevision(workspace: TaskWorkspace | null): string | null {
    const { worktrees, repository } = this.deps;
    if (workspace && worktrees) return worktrees.readRevision(workspace.root);
    return repository?.readRevision() ?? null;
  }

  /**
   * A rework continues the session of the role's last run on the task with the same model (run-4,
   * case 7), and so do a re-review and QA's next run (run-6): the agent keeps what it read, wrote
   * and why it decided, and reads only what is new. So does a run a restart interrupted, and one
   * after the person's answers: neither counts as an attempt, so the attempt alone cannot tell
   * (run-11: 8 runs a restart cut off started over from nothing). A session that ended on its own
   * more than its cache's life ago is not continued: the run starts a new one with its feedback.
   */
  private findResumableSession(spec: AgentRunSpec, model: string): Pick<Run, 'resumedFrom'> {
    const purpose = spec.purpose ?? RunPurpose.Task;
    if (!RESUMED_PURPOSES.has(purpose) || spec.prompt) return {};
    const previous = this.store
      .listRuns()
      .filter(
        run =>
          run.taskId === spec.task.id &&
          run.role === spec.role &&
          (run.purpose ?? RunPurpose.Task) === purpose &&
          run.id !== spec.runId &&
          run.model === model &&
          RESUMABLE_STATUSES.has(run.status) &&
          (run.turns ?? 0) > 0 // a run that failed before its first turn has no session to go on
      )
      .at(-1);
    if (!previous?.sessionId || !isSessionWorthContinuing(previous, Date.now())) return {};
    return { resumedFrom: previous.sessionId };
  }

  private readSessionTotals(sessionId: string | undefined): AgentRunRequest['resumeTotals'] {
    const previous = sessionId
      ? this.store.listRuns().find(run => run.sessionId === sessionId)
      : undefined;
    return previous
      ? {
          usage: previous.sessionUsage ?? previous.usage,
          costUsd: previous.sessionCostUsd ?? previous.costUsd,
        }
      : undefined;
  }

  /** The prompt a run of the spec would get, without running it; null when the provider cannot say. */
  previewPrompt(spec: Omit<AgentRunSpec, 'controller'>): AgentPromptTexts | null {
    const effort = this.chooseEffort(spec);
    return this.deps.provider.previewPrompt?.(this.describeRequest(spec, effort)) ?? null;
  }

  private async callProvider(spec: AgentRunSpec, recorder: RunRecorder): Promise<AgentResult> {
    const { controller } = spec;
    const effort = recorder.current.effort ?? Effort.Medium;
    const { sessionId, resumedFrom } = recorder.current;
    return this.deps.provider.run(
      {
        ...this.describeRequest(spec, effort),
        ...(sessionId ? { sessionId } : {}),
        ...(resumedFrom
          ? { resumeSessionId: resumedFrom, resumeTotals: this.readSessionTotals(resumedFrom) }
          : {}),
      },
      progress => this.recordProgress(progress, { recorder, controller }),
      controller.signal
    );
  }

  /** What the provider is asked: the task, the context, the material, the person's prompt. */
  private describeRequest(spec: Omit<AgentRunSpec, 'controller'>, effort: Effort): AgentRunRequest {
    const { task, role, runId, context, extra } = spec;
    return {
      runId,
      task,
      role,
      purpose: spec.purpose ?? RunPurpose.Task,
      attempt: task.attempt,
      context,
      effort,
      ownerNotes: this.store.listOwnerNotes(task.id),
      ...extra,
      ...(spec.prompt ? { promptOverride: spec.prompt } : {}),
      ...(spec.model ? { model: spec.model } : {}),
      ...([AgentRole.QaAgent, AgentRole.QaReviewer].includes(role)
        ? { verificationEvidence: this.collectEvidence(extra.related) }
        : {}),
    };
  }

  /** Owner results of the verified tasks: their AC trace and self-check (QA, QA review). */
  private collectEvidence(related: readonly Task[]): AgentRunRequest['verificationEvidence'] {
    return related.flatMap(verified => {
      const result = this.store.findLatestResult(verified.id);
      return result
        ? [
            {
              taskId: result.taskId,
              runId: result.runId,
              acTrace: result.acTrace,
              selfCheck: result.selfCheck,
            },
          ]
        : [];
    });
  }

  /** Each step of the agent becomes an event; usage is counted against the run's budget. */
  private recordProgress(
    progress: AgentProgress,
    run: { recorder: RunRecorder; controller: AbortController }
  ): void {
    const { recorder } = run;
    const current = recorder.current;
    switch (progress.type) {
      case ProgressType.PromptBuilt:
        return this.recordPrompt(progress, recorder);
      case ProgressType.SkillLoaded:
        return this.publishRunEvent(current, EventType.RunSkillLoaded, { skill: progress.skill });
      case ProgressType.ToolCall:
        return this.publishRunEvent(current, EventType.RunToolCall, {
          tool: progress.tool,
          input: progress.input,
        });
      case ProgressType.ToolResult:
        return this.publishRunEvent(current, EventType.RunToolResult, {
          tool: progress.tool,
          outcome: progress.outcome,
          detail: progress.detail,
        });
      case ProgressType.FileChanged:
        return this.publishRunEvent(current, EventType.RunFileChanged, {
          path: progress.path,
          change: progress.change,
          scaffoldedBy: progress.scaffoldedBy ?? null,
        });
      case ProgressType.Usage:
        return this.addUsage(progress, run);
      case ProgressType.UsageTotal:
        return this.recordUsageTotal(progress, recorder);
      case ProgressType.Cost:
        return this.recordCost(progress, recorder);
    }
  }

  /** What the agent was told: its size on the run, the texts kept apart for a person to read. */
  private recordPrompt(
    progress: Extract<AgentProgress, { type: ProgressType.PromptBuilt }>,
    recorder: RunRecorder
  ): void {
    if (progress.prompt) this.store.saveRunPrompt(recorder.current.id, progress.prompt);
    recorder.update(
      { promptTokens: { system: progress.systemTokens, task: progress.taskTokens } },
      null
    );
    this.publishRunEvent(recorder.current, EventType.RunPromptBuilt, {
      systemTokens: progress.systemTokens,
      taskTokens: progress.taskTokens,
      estimate: 'characters/4; excludes SDK preset and tool schemas',
    });
  }

  private recordUsageTotal(
    progress: Extract<AgentProgress, { type: 'usage_total' }>,
    recorder: RunRecorder
  ): void {
    recorder.update(
      {
        usage: progress.usage,
        turns: progress.turns,
        ...(progress.sessionUsage ? { sessionUsage: progress.sessionUsage } : {}),
      },
      false
    );
  }

  private recordCost(
    progress: Extract<AgentProgress, { type: 'cost' }>,
    recorder: RunRecorder
  ): void {
    recorder.update(
      {
        costUsd: Math.round(progress.usd * COST_PRECISION) / COST_PRECISION,
        ...(progress.sessionUsd !== undefined ? { sessionCostUsd: progress.sessionUsd } : {}),
      },
      false
    );
  }

  private addUsage(
    progress: Extract<AgentProgress, { type: 'usage' }>,
    run: { recorder: RunRecorder; controller: AbortController }
  ): void {
    const current = run.recorder.current;
    const usage = addUsage(current.usage, progress.delta);
    const cost = Math.max(current.costUsd, computeCostUsd(current.model, usage));
    run.recorder.update(
      {
        usage,
        turns: progress.turn,
        costUsd: cost,
        sessionUsage: addUsage(current.sessionUsage ?? ZERO_USAGE, progress.delta),
        sessionCostUsd: (current.sessionCostUsd ?? 0) + cost - current.costUsd,
      },
      true
    );
    const budget = this.deps.policy.maxRunCostUsd;
    if (cost > budget) run.controller.abort(`run budget $${budget} exceeded`);
  }

  /** Every path in one spelling before any gate, review or store sees it (run-3, case 31). */
  private normalize(
    result: AgentResult | null,
    workspace: TaskWorkspace | null
  ): AgentResult | null {
    if (!result || !workspace) return result;
    const root = workspace.root;
    return normalizePaths(result, {
      root,
      exists: path => existsSync(join(root, path)),
      layers: listTopLevelFolders(root),
    });
  }

  private finishRun(recorder: RunRecorder, outcome: AgentRunOutcome, spec: AgentRunSpec): void {
    const changes = this.readChanges(recorder.current.revision ?? null, spec.workspace);
    recorder.update(
      { status: this.readStatus(outcome), endedAt: new Date().toISOString(), changes },
      null
    );
    const run = recorder.current;
    const { result, failure } = outcome;
    this.publishRunEvent(run, EventType.RunFinished, {
      status: run.status,
      summary: result?.summary ?? failure,
      revision: run.revision ?? null,
      changes: run.changes
        ? {
            files: run.changes.files.length,
            insertions: run.changes.insertions,
            deletions: run.changes.deletions,
          }
        : null,
      usage: run.usage,
      costUsd: run.costUsd,
      turns: run.turns,
      handback: result?.handback?.[0] ?? null,
      questions: result ? listQuestions(result).length : 0,
    });
  }

  private readStatus({ result, failure }: AgentRunOutcome): RunStatus {
    // A run that asks the person or hands the work back did what it should: only the agent's own failure fails it.
    if (result)
      return result.status === AgentStatus.Failed ? RunStatus.Failed : RunStatus.Succeeded;
    return failure && STOPPED_BY_HUMAN.has(failure) ? RunStatus.Stopped : RunStatus.Failed;
  }

  private readChanges(revision: string | null, workspace: TaskWorkspace | null): Run['changes'] {
    if (!revision) return null;
    const { worktrees, repository } = this.deps;
    if (workspace && worktrees) return worktrees.readChanges(workspace.root, revision);
    return repository?.readChanges(revision) ?? null;
  }

  private publishRunEvent(run: Run, type: EventType, data: Record<string, unknown>): void {
    this.kernel.publishEvent({ type, taskId: run.taskId, runId: run.id, data });
  }
}

const MS_PER_SECOND = 1000;

const isOverloaded = (result: AgentResult): boolean =>
  result.status === AgentStatus.Failed && PROVIDER_OVERLOADED.test(result.summary ?? '');

/** The SDK's words when a session used all its turns. */
const OUT_OF_TURNS = /maximum number of turns/i;
const isOutOfTurns = (result: AgentResult): boolean =>
  result.status === AgentStatus.Failed && OUT_OF_TURNS.test(result.summary ?? '');

const CONTINUE_AFTER_TURNS =
  'You used all your turns before your result; your changes so far are in the working copy and in this conversation. Do not start again: finish only what is left, check it once, and return your result.';

/** Waits, unless the run is cancelled meanwhile: then it stops as a cancelled run does. */
async function pauseUnlessCancelled(ms: number, signal: AbortSignal): Promise<void> {
  await new Promise<void>(done => {
    const timer = setTimeout(done, ms);
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        done();
      },
      { once: true }
    );
  });
  if (signal.aborted) throw new AbortedError(String(signal.reason ?? 'aborted'));
}
