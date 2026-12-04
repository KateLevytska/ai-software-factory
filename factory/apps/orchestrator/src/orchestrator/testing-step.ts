// TESTING (thesis 2.5.3): the QA agent writes black-box tests for a task's criteria in the
// task's branch and runs them against the running product; its gates run the whole suite once. Its own work passes its
// gates and the QA reviewer; a failing test is a defect of the task (REWORK), a QA agent that
// cannot produce valid tests stops (BLOCKED). AC a task cannot show yet are deferred until the
// task that makes them verifiable (run-3, case 41).
import { DesignReviewOutcome } from './design-review-step.ts';
import {
  AgentRole,
  GateOutcome,
  TaskState,
  type Task,
  RunPurpose,
} from '../../../../packages/contracts/src/index.ts';
import type { QualityReport } from '../quality/quality-service.ts';
import type { AgentResult, Defect } from '../runtime/provider.ts';
import { buildReviewFeedback } from '../quality/consistency-gates.ts';
import { selectPreviousReview } from './review-step.ts';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { WorkspaceFiles } from '../quality/service/workspace-files.ts';
import { findSuiteTrouble, SuiteTrouble } from '../quality/service/suite-verdict.ts';
import { omitSkippedDefects } from './task-report.ts';
import {
  buildQaFeedbackKey,
  buildQaReviewOnlyKey,
  PROVIDER_LIMIT,
  ROLE_SESSIONS_KIND,
  TESTED_ROLES,
} from './orchestrator.constants.ts';
import { OrchestratorPart, type TaskRunRef } from './orchestrator-part.ts';
import { TransitionType, EnvironmentPhase } from '../domain/transition-input.ts';
import { AgentStatus, ReviewVerdict, VerificationOutcome } from '../runtime/agent-values.ts';
import { listVerifiedDesigns } from './upstream-designs.ts';

const PROVIDER_REFUSED = 'the agent provider refused';
/** Digits of the QA cost in a stop reason. */
const COST_DIGITS = 2;
/** The run statuses of a QA run that may still have written and run valid tests. */
const FAILED_BUT_WORKED: ReadonlySet<string> = new Set(['failed', 'needs_rework']);

/** A task verified in this QA run: the task itself, or one whose AC were deferred until it. */
interface Verification {
  readonly task: Task;
  /** Finished tasks with AC deferred until this task, each narrowed to those AC. */
  readonly carried: readonly Task[];
  /** The QA task: what the QA agent is asked to do. */
  readonly qaTask: Task;
  readonly run: TaskRunRef;
  /** After a fix: the tests of the defects QA reported last time, the only ones the suites run. */
  readonly recheckTests: readonly string[];
}

/** What one QA attempt ended with: done (verified, stopped or cancelled), try again, or (after the QA review) go on. */
/** A stored QA run reused: the verification is over, its tests fail their gates, or QA tries anew. */
enum ReuseOutcome {
  Done = 'done',
  Problems = 'problems',
  Retry = 'retry',
}

enum AttemptOutcome {
  Done = 'done',
  Retry = 'retry',
  Approved = 'approved',
}

/** The tries of one verification: what they cost and why the last one failed. */
/** How many QA runs a verification may spend: on failed gates, and on returns of the QA reviewer. */
export interface QaLimits {
  readonly failures: number;
  readonly reviews: number;
}

export class QaAttempts {
  private latestFeedback: string | null = null;
  private latestError = 'QA did not run';
  private previousError: string | null = null;
  private spent = 0;
  private failures = 0;
  private reviewReturns = 0;
  private readonly budget: number;

  constructor(budget: number) {
    this.budget = budget;
  }

  /** What the next QA run is told: why the last one failed. */
  get feedback(): string | null {
    return this.latestFeedback;
  }

  get lastError(): string {
    return this.latestError;
  }

  get remainingBudget(): number {
    return Math.max(0, this.budget - this.spent);
  }

  /**
   * A QA run that did not pass. Failed gates and returns of the QA reviewer are counted apart
   * (run-4, case 36): two runs lost on conventions must not leave the review no round of its own.
   */
  fail(error: string, byReview = false): void {
    this.latestError = error;
    this.latestFeedback = error;
    if (byReview) this.reviewReturns++;
    else this.failures++;
  }

  /** What the first run of a verification already knows: the last review of the QA tests. */
  carry(feedback: string): void {
    this.latestFeedback = feedback;
  }

  isExhausted(limits: QaLimits): boolean {
    return this.failures >= limits.failures || this.reviewReturns > limits.reviews;
  }

  /** Why QA stops before its next attempt: a provider limit, the budget, or no progress (resources, run-3). */
  findStopReason(cost: number): string | null {
    this.spent += cost;
    if (PROVIDER_LIMIT.test(this.lastError))
      return `${PROVIDER_REFUSED} (limit): ${this.lastError}`;
    if (this.spent >= this.budget)
      return `QA budget $${this.budget} spent ($${this.spent.toFixed(COST_DIGITS)}) without valid tests: ${this.lastError}`;
    if (this.previousError === this.lastError)
      return `QA failed twice for the same reason, a third run would not help: ${this.lastError}`;
    this.previousError = this.lastError;
    return null;
  }
}

const formatOptional = (prefix: string, value: string | undefined): string =>
  value ? `${prefix}${value}` : '';

function describeDefect(defect: Defect): string {
  const where = `${formatOptional(' ', defect.acId)}${formatOptional(' ', defect.ruleId)}`;
  return `QA ${defect.id}${where}: ${defect.title} — test ${defect.test}: expected ${defect.expected}; actual ${defect.actual}`;
}

/** A QA run that wrote and ran tests is judged by its gates even when it calls itself failed (run-3, B-01). */
function isUsable(result: AgentResult): boolean {
  if (result.status === AgentStatus.Completed) return true;
  const wroteTests = (result.verified?.length ?? 0) > 0 || result.changedFiles.length > 0;
  return wroteTests && FAILED_BUT_WORKED.has(result.status);
}

const listDeferred = (result: AgentResult) =>
  (result.verified ?? []).filter(
    criterion => criterion.outcome === VerificationOutcome.Deferred && criterion.until
  );

/** What the gates of a recheck run: only the defects' tests; nothing for a first verification. */
const describeRecheck = (verification: Verification): { recheckTests?: readonly string[] } =>
  verification.recheckTests.length ? { recheckTests: verification.recheckTests } : {};

/** Every task a task waits for, directly or through others. */
export function listDependencies(task: Task, tasks: readonly Task[]): Set<string> {
  const byId = new Map(tasks.map(candidate => [candidate.id, candidate]));
  const seen = new Set<string>();
  const pending = [...task.dependsOn];
  while (pending.length) {
    const id = pending.pop()!;
    if (seen.has(id)) continue;
    seen.add(id);
    pending.push(...(byId.get(id)?.dependsOn ?? []));
  }
  return seen;
}

/** The QA task that verifies a frontend or backend task (and the AC deferred to it) on the running product. */
export function buildQaTask(task: Task, carried: readonly Task[] = []): Task {
  const browser = task.role === AgentRole.FrontendAgent;
  const deferred = carried
    .map(other => `${other.id} ${other.acceptanceCriteria.map(ac => ac.id).join(', ')}`)
    .join('; ');
  const also = carried.length ? ` Also verify the AC deferred until ${task.id}: ${deferred}.` : '';
  const how = browser ? 'browser' : 'API';
  return {
    ...task,
    role: AgentRole.QaAgent,
    kind: browser ? 'User journey' : 'API acceptance suite',
    title: `Verify ${task.id} · ${task.title}`,
    description:
      `Black-box verification of ${task.id} on the running product (${how} tests in qa/); the Factory's gates then run the whole suite once as the regression check.${also} ${task.description ?? ''}`.trim(),
    gate: null,
    dependsOn: [],
    verifies: [task.id, ...carried.map(other => other.id)],
    acceptanceCriteria: [
      {
        id: 'AC-1',
        text: `Every acceptance criterion and domain rule of ${task.id} is verified by a black-box test of the running product`,
      },
    ],
  };
}

export class TestingStep extends OrchestratorPart {
  /** TESTING: frontend and backend work is verified by QA on the running product before it is DONE. */
  isNeeded(task: Task): boolean {
    return (
      Boolean(this.deps.policy.testing) &&
      Boolean(this.deps.quality[AgentRole.QaAgent]) &&
      TESTED_ROLES.has(task.role)
    );
  }

  /**
   * Whether the task's design review waits for the Role sessions task: one is planned and not done
   * yet, and it does not wait for this task itself (the sign-in screen is photographed without one).
   */
  waitsForRoleSessions(task: Task): boolean {
    if (!this.parts.design.isNeeded(task)) return false;
    const tasks = this.store.listTasks(this.deps.projectId);
    const sessions = tasks.find(
      candidate => candidate.kind === ROLE_SESSIONS_KIND && candidate.state !== TaskState.Done
    );
    return Boolean(sessions) && !listDependencies(sessions!, tasks).has(task.id);
  }

  /**
   * The tests of the defects the last QA of the task reported: after the developer's fix only those
   * run (owner, 22.11: the first verification checks everything, the next ones only its bugs).
   */
  private listRecheckTests(task: Task): string[] {
    const last = this.store.listQaResults(task.id).at(-1);
    return [...new Set((last?.defects ?? []).map(defect => defect.test).filter(Boolean))];
  }

  /** Merged work waiting for QA (READY_TO_TEST) when the Factory starts, e.g. QA stopped by a restart (case 21). */
  resumeWaitingTests(): void {
    const waiting = this.store
      .listTasks(this.deps.projectId)
      .filter(task => task.state === TaskState.ReadyToTest && !this.kernel.active.has(task.id));
    for (const task of waiting) {
      const result = this.store.findLatestResult(task.id);
      if (result) void this.pipeline.continueTesting(task, result.runId);
    }
  }

  /** Verifies a merged task on the running product (READY_TO_TEST → IN_TEST → DONE / REWORK / BLOCKED). */
  async testTask(task: Task, run: TaskRunRef): Promise<void> {
    if (!(await this.beginTesting(task))) return;
    // The designer looks at the screens first: QA does not spend its budget on a look sent back.
    if (
      this.parts.design.isNeeded(task) &&
      (await this.parts.design.reviewDesign(task, run)) !== DesignReviewOutcome.Passed
    )
      return;
    const carried = this.findCarried(task);
    const verification: Verification = {
      task,
      carried,
      qaTask: buildQaTask(task, carried),
      run,
      recheckTests: this.listRecheckTests(task),
    };
    const attempts = new QaAttempts(this.deps.policy.maxVerificationCostUsd ?? Infinity);
    const notes = [
      this.describeLastQaReview(task),
      this.store.readFeedback(buildQaFeedbackKey(task.id)),
    ].filter(Boolean);
    if (notes.length) attempts.carry(notes.join('\n\n'));
    this.store.saveFeedback(buildQaFeedbackKey(task.id), null);
    const reworks = this.kernel.getTransitionPolicy(AgentRole.QaAgent).maxAutoRework;
    const limits: QaLimits = { failures: reworks + 1, reviews: reworks };
    if (await this.reuseStoredQaRun(verification, attempts)) return;
    let attempt = 0;
    while (!attempts.isExhausted(limits)) {
      // A person who accepted or stopped the task ended the verification (run-11: QA ran on).
      if (!this.isStillIn(task.id, TaskState.InTest)) return;
      attempt++;
      if ((await this.runAttempt(verification, { attempt, attempts })) === AttemptOutcome.Done)
        return;
    }
    this.failAfterAttempts(
      task,
      `${attempt} QA run(s) did not produce valid tests: ${attempts.lastError}`
    );
  }

  /**
   * Completed QA work survives a restart and an interrupted reviewer: saved as soon as QA's result
   * is stored, so a restart during its gates or its review runs those again on that result instead
   * of a new QA run (run-12: 12 QA runs again after one restart). Suites always run again on restore.
   */
  private qaCheckpointKey(task: Task): string {
    return `qa-review-checkpoint:${task.id}`;
  }

  private qaSignature(verification: Verification): string {
    const root = verification.run.workspace?.root;
    const sources = root
      ? ['frontend', 'backend', 'qa', 'contracts', 'docs'].map(layer => {
          const path = join(root, layer);
          return existsSync(path) ? new WorkspaceFiles(path, layer).computeFingerprint() : '';
        })
      : [];
    return createHash('sha256')
      .update(
        JSON.stringify({
          // Not main's revision: other tasks merge all the time, and the restored QA work goes
          // through its suites again on the current product anyway.
          sources,
          verified: this.listVerified(verification).map(task => ({
            id: task.id,
            acceptanceCriteria: task.acceptanceCriteria,
            domainRules: task.domainRules,
          })),
          artifacts: this.store.listCurrentArtifacts(),
        })
      )
      .digest('hex');
  }

  private saveQaCheckpoint(verification: Verification, qaRunId: string): void {
    this.store.saveFeedback(
      this.qaCheckpointKey(verification.task),
      JSON.stringify({
        runId: verification.run.runId,
        qaRunId,
        signature: this.qaSignature(verification),
      })
    );
  }

  private async restoreQaReview(
    verification: Verification,
    attempts: QaAttempts
  ): Promise<boolean> {
    const key = this.qaCheckpointKey(verification.task);
    const saved = this.store.readFeedback(key);
    if (!saved) return false;
    let checkpoint: { runId: string; qaRunId: string; signature: string };
    try {
      checkpoint = JSON.parse(saved) as typeof checkpoint;
    } catch {
      this.store.saveFeedback(key, null);
      return false;
    }
    const result = this.store
      .listQaResults(verification.task.id)
      .find(candidate => candidate.runId === checkpoint.qaRunId);
    if (
      !result ||
      checkpoint.runId !== verification.run.runId ||
      checkpoint.signature !== this.qaSignature(verification)
    ) {
      this.store.saveFeedback(key, null);
      return false;
    }
    const reused = await this.reuseQaRun(verification, attempts, result);
    if (reused === ReuseOutcome.Problems) this.store.saveFeedback(key, null);
    return reused === ReuseOutcome.Done;
  }

  /** A QA run that needs no new one: interrupted before its review, or sent to its reviewer. */
  private async reuseStoredQaRun(
    verification: Verification,
    attempts: QaAttempts
  ): Promise<boolean> {
    return (
      (await this.restoreQaReview(verification, attempts)) ||
      this.reviewLastQaRun(verification, attempts)
    );
  }

  /**
   * A person sent the task back to the QA reviewer (24.11): QA's last tests are checked and reviewed
   * again with her report, without a new QA run. False: there are none, or they no longer pass.
   */
  private async reviewLastQaRun(
    verification: Verification,
    attempts: QaAttempts
  ): Promise<boolean> {
    const key = buildQaReviewOnlyKey(verification.task.id);
    if (!this.store.readFeedback(key)) return false;
    this.store.saveFeedback(key, null);
    const result = this.store.listQaResults(verification.task.id).at(-1);
    if (!result) return false;
    return (await this.reuseQaRun(verification, attempts, result)) === ReuseOutcome.Done;
  }

  /** A stored QA run through its gates and its review again: done, stopped, or found wanting. */
  private async reuseQaRun(
    verification: Verification,
    attempts: QaAttempts,
    result: AgentResult
  ): Promise<ReuseOutcome> {
    const qaRunId = result.runId;
    const report = await this.evaluateHoldingQaSlot(verification, verification.run.signal, () =>
      this.parts.gates.evaluate(
        {
          role: AgentRole.QaAgent,
          request: {
            task: verification.qaTask,
            runId: qaRunId,
            result,
            related: this.listVerified(verification),
            ...describeRecheck(verification),
          },
          signal: verification.run.signal,
          workspace: verification.run.workspace,
        },
        this.parts.backlog.readUpstream()
      )
    );
    if (verification.run.signal.aborted || !this.isStillIn(verification.task.id, TaskState.InTest))
      return ReuseOutcome.Done;
    if (this.findQaProblems(report, result, verification)) return ReuseOutcome.Problems;
    const outcome = await this.acceptQaRun(verification, {
      qaRunId,
      result,
      report,
      signal: verification.run.signal,
      attempts,
    });
    return outcome === AttemptOutcome.Done ? ReuseOutcome.Done : ReuseOutcome.Retry;
  }

  /**
   * The last review of this task's QA tests, when it asked for changes: a verification that starts
   * again (after a Resume, or after a fix of the task) begins with what it asked (run-4, case 36).
   */
  private describeLastQaReview(task: Task): string | null {
    const previous = selectPreviousReview(this.store.listReviews(task.id, true), () => null);
    if (!previous) return null;
    const findings = buildReviewFeedback({
      review: { verdict: ReviewVerdict.RequestChanges, checked: [], findings: previous.findings },
    });
    return findings
      ? `The last review of your tests (${previous.runId}) asked for these changes; make them first:\n${findings}`
      : null;
  }

  /**
   * QA tests the task on what main has now: what other tasks merged since — their QA helpers and
   * types above all — comes into the task's branch before every attempt, so QA reuses them instead
   * of writing copies (run-8: B-03 ran three QA rounds on its developer's commit, never saw B-02's
   * \`qa/support\`, and its copies were sent back by review and conflicted at the merge). A conflict
   * leaves the branch as it was: the review of the merge settles it, not QA.
   */
  private followMain(verification: Verification): void {
    const worktrees = this.deps.worktrees;
    const root = verification.run.workspace?.root;
    if (!worktrees || !root) return;
    const update = worktrees.mergeMain(root);
    if (update.conflicts.length) worktrees.abortMerge(root);
  }

  /** QA takes the merged task: READY_TO_TEST → IN_TEST (case 21). */
  /**
   * Moves the task into testing on a running product. The photos of a screen behind sign-in need
   * the role sessions: until they are done the task waits in READY_TO_TEST (run-11: F-11 twice and
   * F-22 photographed the sign-in page).
   */
  private async beginTesting(task: Task): Promise<boolean> {
    if (this.waitsForRoleSessions(task)) return false;
    return this.startTesting(task) && (await this.isProductRunning(task));
  }

  private startTesting(task: Task): boolean {
    const waiting = this.kernel.requireTask(task.id);
    if (waiting.state === TaskState.ReadyToTest)
      this.kernel.apply(waiting, { type: TransitionType.TestStarted }, 'qa');
    return this.isStillIn(task.id, TaskState.InTest);
  }

  /** ready() already repaired what the Factory can (ports, database); the rest is the environment. */
  private async isProductRunning(task: Task): Promise<boolean> {
    const product = this.deps.product;
    if (!product || (await product.ready())) return true;
    const current = this.kernel.requireTask(task.id);
    const why = product.problem?.() ?? 'it does not answer';
    if (current.state === TaskState.InTest)
      this.kernel.apply(
        current,
        {
          type: TransitionType.EnvironmentFailed,
          phase: EnvironmentPhase.Testing,
          reason: `the product is not running (Product preview): ${why}`,
        },
        'environment'
      );
    return false;
  }

  private async runAttempt(
    verification: Verification,
    tries: { readonly attempt: number; readonly attempts: QaAttempts }
  ): Promise<AttemptOutcome> {
    const { task, run } = verification;
    const qaRunId = this.kernel.allocateRunId(`${run.runId}-qa${tries.attempt}`);
    this.followMain(verification);
    const { result, failure, signal } = await this.runQaAgent(verification, { qaRunId, ...tries });
    if (run.signal.aborted || !this.isStillIn(task.id, TaskState.InTest))
      return AttemptOutcome.Done;
    // QA that says the environment stopped it waits for the repair, even with tests written:
    // its gates would only fail the same way and spend its budget (run-6, B-02: $4.63 for 404s).
    if (result?.environmentProblem) {
      this.store.saveResult(result);
      return this.stopOnEnvironment(task, result.environmentProblem);
    }
    if (!result || !isUsable(result))
      return this.failQaRun(task, tries.attempts, { result, failure, qaRunId });
    this.store.saveResult(result);
    this.saveQaCheckpoint(verification, qaRunId);
    return this.judgeQaRun(verification, { ...tries, qaRunId, result, signal });
  }

  /** A usable QA run through its gates: accepted, tried again, or stopped on the environment. */
  private async judgeQaRun(
    verification: Verification,
    qa: {
      readonly qaRunId: string;
      readonly attempt: number;
      readonly attempts: QaAttempts;
      readonly result: AgentResult;
      readonly signal: AbortSignal;
    }
  ): Promise<AttemptOutcome> {
    const { task } = verification;
    const report = await this.evaluateQaGates(verification, qa);
    if (!this.isStillIn(task.id, TaskState.InTest)) return AttemptOutcome.Done;
    // Twice unable to reach the product: the environment's, not an attempt of QA (run-8, G04).
    if (findSuiteTrouble(listFailedDetails(report)) === SuiteTrouble.Unreachable)
      return this.stopOnEnvironment(task, report.reason ?? SuiteTrouble.Unreachable);
    const problems = this.findQaProblems(report, qa.result, verification);
    if (problems) {
      this.store.saveFeedback(this.qaCheckpointKey(task), null);
      return this.stopOrRetry(task, qa.attempts, { error: problems, qaRunId: qa.qaRunId });
    }
    return this.acceptQaRun(verification, { ...qa, report });
  }

  /**
   * QA's gates on its result. Suites that failed only on the environment (the product did not
   * answer, or files ran out of time under load) run once more before anything counts against QA
   * (run-8, G04: $11.43 of full QA runs for errors that were not the tests').
   */
  private async evaluateQaGates(
    verification: Verification,
    qa: {
      readonly qaRunId: string;
      readonly attempt: number;
      readonly result: AgentResult;
      readonly signal: AbortSignal;
    }
  ): Promise<QualityReport> {
    const { qaTask, run } = verification;
    const evaluate = () =>
      this.evaluateHoldingQaSlot(verification, qa.signal, () =>
        this.parts.gates.evaluate(
          {
            role: AgentRole.QaAgent,
            request: {
              task: qaTask,
              runId: qa.qaRunId,
              attempt: qa.attempt,
              result: qa.result,
              related: this.listVerified(verification),
              ...describeRecheck(verification),
            },
            signal: qa.signal,
            workspace: run.workspace,
          },
          this.parts.backlog.readUpstream()
        )
      );
    const first = await evaluate();
    return findSuiteTrouble(listFailedDetails(first)) ? evaluate() : first;
  }

  /**
   * Runs the QA gates holding the QA slot of the task's layer, as the QA agent did: the e2e suite of
   * one task never runs while another QA agent tests the same product (run-8: two suites at once
   * timed out each other's tests, and every task went round QA again).
   */
  private async evaluateHoldingQaSlot(
    verification: Verification,
    signal: AbortSignal,
    evaluate: () => Promise<QualityReport>
  ): Promise<QualityReport> {
    const { task, qaTask } = verification;
    const slot = { role: AgentRole.QaAgent, lane: qaTask.kind, priority: true };
    await this.kernel.claimRole(task.id, slot, signal);
    try {
      return await evaluate();
    } finally {
      this.kernel.releaseRole(task.id);
      this.pipeline.scheduleTasks();
    }
  }

  private async runQaAgent(
    verification: Verification,
    tries: { readonly qaRunId: string; readonly attempt: number; readonly attempts: QaAttempts }
  ): Promise<{ result: AgentResult | null; failure: string | null; signal: AbortSignal }> {
    const { task, qaTask, run } = verification;
    const verified = this.listVerified(verification);
    const context = this.deps.contextBuilder.build(qaTask, verified, {
      artifacts: this.store.listCurrentArtifacts(),
      designs: listVerifiedDesigns(verified, {
        tasks: this.store.listTasks(this.deps.projectId),
        findLatestResult: id => this.store.findLatestResult(id),
      }),
    });
    return this.runAsSubRun(
      { taskId: task.id, runId: tries.qaRunId, signal: run.signal },
      async controller => {
        const outcome = await this.parts.agentRuns.runAgent({
          task: { ...qaTask, attempt: tries.attempt },
          role: AgentRole.QaAgent,
          runId: tries.qaRunId,
          context,
          controller,
          extra: {
            feedback: tries.attempts.feedback,
            related: verified,
            upstream: this.parts.backlog.readUpstream(),
            decisions: this.store.listDecisions(),
            ...(run.workspace ? { workspaceRoot: run.workspace.root } : {}),
          },
          workspace: run.workspace,
          purpose: RunPurpose.Qa,
        });
        return { ...outcome, signal: controller.signal };
      }
    );
  }

  /** Why a QA run is not good enough: its gates failed, or a deferral waits for the wrong task. */
  private findQaProblems(
    report: QualityReport,
    result: AgentResult,
    verification: Verification
  ): string | null {
    const gates = report.passed ? null : (report.reason ?? 'QA gates failed');
    const deferrals = this.findBadDeferrals(result, this.listVerified(verification));
    return [gates, deferrals].filter(Boolean).join('; ') || null;
  }

  /** A failed attempt: stop when another would not help, otherwise try again with the reason. */
  private stopOrRetry(
    task: Task,
    attempts: QaAttempts,
    failed: { readonly error: string; readonly qaRunId: string; readonly byReview?: boolean }
  ): AttemptOutcome {
    attempts.fail(failed.error, failed.byReview);
    const reason = attempts.findStopReason(this.measureQaCost(failed.qaRunId));
    return this.stopTesting(task, reason) ? AttemptOutcome.Done : AttemptOutcome.Retry;
  }

  /** What a QA run and its reviews cost. */
  private measureQaCost(qaRunId: string): number {
    return this.store
      .listRuns()
      .filter(run => run.id === qaRunId || run.id.startsWith(`${qaRunId}-review`))
      .reduce((total, run) => total + run.costUsd, 0);
  }

  /** Valid QA work: its review, its commit and merge, then the verdict on the task. */
  private async acceptQaRun(
    verification: Verification,
    qa: {
      readonly qaRunId: string;
      readonly result: AgentResult;
      readonly report: QualityReport;
      readonly signal: AbortSignal;
      readonly attempts: QaAttempts;
    }
  ): Promise<AttemptOutcome> {
    const { task, run } = verification;
    const reviewed = qa.result.changedFiles.length
      ? await this.reviewQaRun(verification, qa)
      : AttemptOutcome.Approved;
    if (reviewed !== AttemptOutcome.Approved) return reviewed;
    if (run.workspace)
      this.parts.integration.commitRun(task, {
        workspace: run.workspace,
        runId: qa.qaRunId,
        result: qa.result,
      });
    const merged = await this.parts.merges.mergeWork(task, {
      runId: qa.qaRunId,
      workspace: run.workspace,
      signal: qa.signal,
    });
    if (!this.isStillIn(task.id, TaskState.InTest)) return AttemptOutcome.Done;
    if (merged.ok) return this.concludeTesting(verification, qa);
    qa.attempts.fail(merged.reason);
    return AttemptOutcome.Retry;
  }

  /** The QA reviewer judges the tests QA wrote: approved, or the attempt ends (done) or QA tries again (retry). */
  private async reviewQaRun(
    verification: Verification,
    qa: {
      readonly qaRunId: string;
      readonly result: AgentResult;
      readonly signal: AbortSignal;
      readonly attempts: QaAttempts;
    }
  ): Promise<AttemptOutcome> {
    const { task, qaTask, run } = verification;
    const verdict = await this.parts.reviews.reviewRun({
      task,
      subject: qaTask,
      related: this.listVerified(verification),
      maxCostUsd: qa.attempts.remainingBudget,
      reviewed: qa.result,
      runId: qa.qaRunId,
      signal: qa.signal,
      workspace: run.workspace,
      purpose: RunPurpose.QaReview,
    });
    if (!verdict || !this.isStillIn(task.id, TaskState.InTest)) return AttemptOutcome.Done;
    if (verdict.approved && !verdict.error) return AttemptOutcome.Approved;
    if (verdict.error) {
      const reason = PROVIDER_LIMIT.test(verdict.error)
        ? `${PROVIDER_REFUSED} (limit): ${verdict.error}`
        : `QA review report is invalid; tests were kept: ${verdict.error}`;
      this.stopTesting(task, reason);
      return AttemptOutcome.Done;
    }
    this.store.saveFeedback(this.qaCheckpointKey(task), null);
    const error = verdict.error ?? verdict.reason ?? 'QA review requested changes';
    return this.stopOrRetry(task, qa.attempts, {
      error,
      qaRunId: qa.qaRunId,
      byReview: !verdict.error,
    });
  }

  /** The verdict: defects send the task back, AC deferred now are kept, the pull request hears it. */
  private concludeTesting(
    verification: Verification,
    qa: { readonly qaRunId: string; readonly result: AgentResult; readonly report: QualityReport }
  ): AttemptOutcome {
    const { task, carried, qaTask } = verification;
    this.store.saveFeedback(this.qaCheckpointKey(task), null);
    const deferredNote = this.recordDeferrals(verification, qa.result);
    const settled = this.kernel.requireTask(task.id);
    const carriedIds = new Set(carried.map(other => other.id));
    // Defects the person skipped do not reopen their task (run-4).
    const defects = omitSkippedDefects(qa.report.defects, id => this.store.findTask(id));
    const others = defects.filter(defect => carriedIds.has(defect.taskId));
    if (others.length) this.parts.backlog.returnDefectsToOwners(qaTask, others);
    const own = defects.filter(defect => defect.taskId === task.id);
    const summary = own.length ? own.map(describeDefect).join('\n') : null;
    const verdict = summary
      ? `${own.length} defect(s) ❌\n\n${summary}`
      : 'all criteria verified on the running product ✅';
    void this.parts.integration.commentOnPullRequest(
      settled,
      `**QA (${qa.qaRunId})**: ${verdict}${deferredNote}`
    );
    const next = this.kernel.apply(
      settled,
      {
        type: TransitionType.TestResult,
        passed: !summary,
        ...(summary ? { reason: summary } : {}),
      },
      'qa'
    );
    if (next.state === TaskState.Rework && summary) this.store.saveFeedback(next.id, summary);
    return AttemptOutcome.Done;
  }

  private failAfterAttempts(task: Task, error: string): void {
    const current = this.kernel.requireTask(task.id);
    if (current.state === TaskState.InTest)
      this.kernel.apply(current, { type: TransitionType.TestResult, passed: false, error }, 'qa');
  }

  /** A QA run without a usable result: the environment stopped it (no attempt), or it failed. */
  private failQaRun(
    task: Task,
    attempts: QaAttempts,
    run: {
      readonly result: AgentResult | null;
      readonly failure: string | null;
      readonly qaRunId: string;
    }
  ): AttemptOutcome {
    const { result, failure, qaRunId } = run;
    if (result?.environmentProblem) return this.stopOnEnvironment(task, result.environmentProblem);
    return this.stopOrRetry(task, attempts, {
      error: failure ?? result?.summary ?? 'QA run failed',
      qaRunId,
    });
  }

  /** QA says the environment stopped it: not an attempt, the task waits for the repair (run-4, case 42). */
  private stopOnEnvironment(task: Task, problem: string): AttemptOutcome {
    const current = this.kernel.requireTask(task.id);
    if (current.state === TaskState.InTest)
      this.kernel.apply(
        current,
        {
          type: TransitionType.EnvironmentFailed,
          phase: EnvironmentPhase.Testing,
          reason: `QA was stopped by the environment: ${problem}`,
        },
        'environment'
      );
    return AttemptOutcome.Done;
  }

  /** Stops QA for good (BLOCKED, or waiting for the provider) instead of another attempt; true when it did. */
  private stopTesting(task: Task, reason: string | null): boolean {
    if (!reason) return false;
    const current = this.kernel.requireTask(task.id);
    if (current.state !== TaskState.InTest) return true;
    // A provider limit is the environment: the task goes back to QA by itself after a restart.
    if (reason.startsWith(PROVIDER_REFUSED)) {
      this.parts.scheduler.pauseOnProviderLimit(reason);
      this.kernel.apply(
        current,
        { type: TransitionType.EnvironmentFailed, phase: EnvironmentPhase.Testing, reason },
        'environment'
      );
    } else
      this.kernel.apply(
        current,
        { type: TransitionType.TestResult, passed: false, error: reason },
        'qa'
      );
    return true;
  }

  private listVerified(verification: Verification): Task[] {
    return [verification.task, ...verification.carried];
  }

  /**
   * Finished tasks with AC deferred until `task` (run-3, case 41), each narrowed to those AC:
   * QA verifies them together with `task`, now that it makes them verifiable.
   */
  private findCarried(task: Task): Task[] {
    return this.store
      .listTasks(this.deps.projectId)
      .filter(other => other.id !== task.id)
      .map(other => ({
        other,
        ids: new Set(
          (other.deferred ?? [])
            .filter(criterion => criterion.until === task.id)
            .map(criterion => criterion.acId)
        ),
      }))
      .filter(({ ids }) => ids.size > 0)
      .map(({ other, ids }) => ({
        ...other,
        acceptanceCriteria: other.acceptanceCriteria.filter(ac => ids.has(ac.id)),
      }));
  }

  /** A deferral must wait for a task that exists and is not done yet; null when all are fine. */
  private findBadDeferrals(result: AgentResult, verified: readonly Task[]): string | null {
    const ids = new Set(verified.map(task => task.id));
    const problems = listDeferred(result)
      .map(criterion => this.describeBadDeferral(criterion, ids))
      .filter(Boolean);
    return problems.length ? `deferral: ${problems.join('; ')}` : null;
  }

  private describeBadDeferral(
    criterion: { readonly taskId: string; readonly acId: string; readonly until?: string },
    verifiedNow: ReadonlySet<string>
  ): string | null {
    const until = criterion.until ?? '';
    const where = `${criterion.taskId} ${criterion.acId}`;
    const target = this.store.findTask(until);
    if (!target) return `${where}: deferred until ${until}, which is not a task`;
    if (target.state === TaskState.Done) return `${where}: ${until} is done, verify it now`;
    return verifiedNow.has(until)
      ? `${where}: deferred until ${until}, which is verified in this run`
      : null;
  }

  /** Keeps the deferred AC on their tasks; returns a line for the QA comment. */
  private recordDeferrals(verification: Verification, result: AgentResult): string {
    const deferred = listDeferred(result);
    for (const tested of this.listVerified(verification)) this.updateDeferred(tested, deferred);
    if (!deferred.length) return '';
    const listed = deferred.map(
      criterion =>
        `${criterion.taskId} ${criterion.acId} → ${criterion.until} (${criterion.reason ?? ''})`
    );
    return `\n\nDeferred until the task that makes them verifiable: ${listed.join('; ')}`;
  }

  /** AC verified now leave the task's deferred list; AC deferred now join it. */
  private updateDeferred(tested: Task, deferred: ReturnType<typeof listDeferred>): void {
    const current = this.kernel.requireTask(tested.id);
    const checkedNow = new Set(tested.acceptanceCriteria.map(ac => ac.id));
    const kept = (current.deferred ?? []).filter(criterion => !checkedNow.has(criterion.acId));
    const added = deferred
      .filter(criterion => criterion.taskId === tested.id)
      .map(criterion => ({
        acId: criterion.acId,
        until: criterion.until ?? '',
        reason: criterion.reason ?? '',
      }));
    const next = [...kept, ...added];
    if (JSON.stringify(next) !== JSON.stringify(current.deferred ?? []))
      this.store.saveTask({ ...current, deferred: next });
  }
}

/** What the failed checks of a report say. */
const listFailedDetails = (report: QualityReport): string[] =>
  report.checks.filter(check => check.outcome === GateOutcome.Fail).map(check => check.detail);
