// Deterministic orchestrator of the AI Software Factory (thesis 2.4, 3.3): the one entry the API
// and the Factory use. It composes the parts — scheduling, runs, checks, review, testing, the
// repository, the backlog, human decisions, the snapshot — and passes a task from one to the next.
import {
  HumanDecisionKind,
  EventType,
  FactoryMode,
  type AgentRole,
  type ApprovalView,
  type ReportItem,
  type Effort,
  type HumanDecisionRequest,
  type AdoptDraftRequest,
  type AgentPromptTexts,
  type IncorrectFindingRequest,
  type LabCodeView,
  type LabFileDiff,
  type ReviewCase,
  type LabAnalytics,
  type LabExperimentView,
  type LabStepRequest,
  type LabView,
  type NewLabExperimentRequest,
  type NewTaskRequest,
  type BugReport,
  type ProductDocs,
  type TaskDiff,
  type ReturnRecipient,
  type ProjectSnapshot,
  type Task,
  type TaskPriority,
  type BrandVariantChoice,
  type BrandVariantsRequest,
} from '../../../../packages/contracts/src/index.ts';
import type { AgentResult } from '../runtime/provider.ts';
import { AgentRuns } from './agent-runs.ts';
import { BacklogService } from './backlog-service.ts';
import { HumanDecisions } from './human-decisions.ts';
import { BrandVariants } from './brand-variants.ts';
import { LabBench } from './lab-bench.ts';
import type {
  EnvironmentResume,
  OrchestratorParts,
  Pipeline,
  SentBackWork,
} from './orchestrator-part.ts';
import type { OrchestratorDeps } from './orchestrator.types.ts';
import { QualityGates } from './quality-gates.ts';
import { RepositoryIntegration } from './repository-integration.ts';
import { MergeStep } from './merge-step.ts';
import { DesignReviewStep } from './design-review-step.ts';
import { ReviewStep } from './review-step.ts';
import { Scheduler } from './scheduler.ts';
import { SnapshotView } from './snapshot-view.ts';
import { TaskKernel } from './task-kernel.ts';
import { TaskRunner } from './task-runner.ts';
import { TestingStep } from './testing-step.ts';
import { ValidationStep } from './validation-step.ts';
import { readBugReports, readTaskReport } from './task-report.ts';
import { ReturnStep, TransitionType } from '../domain/transition-input.ts';
import { parseUnifiedDiff } from '../runtime/unified-diff.ts';
import { buildProductDocs } from '../reports/product-docs.ts';
import { listCitedRules } from './task-report.ts';
import { ROLE_SESSIONS_KIND } from './orchestrator.constants.ts';

export type {
  EnvironmentHealer,
  OrchestratorDeps,
  OrchestratorPolicy,
  ProductUnderTest,
} from './orchestrator.types.ts';

/** Why a task's diff cannot be shown. */
const NO_REPOSITORY = 'The Factory runs without worktrees here: there is no branch to compare.';
const NO_BRANCH = 'The task has no commit yet.';

export class Orchestrator implements Pipeline {
  readonly parts: OrchestratorParts;
  private readonly kernel: TaskKernel;
  private readonly decisions: HumanDecisions;
  private readonly view: SnapshotView;
  private readonly brandVariants: BrandVariants;
  private readonly runner: TaskRunner;
  private readonly lab: LabBench;
  private recovery: Promise<void> = Promise.resolve();

  constructor(deps: OrchestratorDeps) {
    this.kernel = new TaskKernel(deps);
    this.parts = {
      backlog: new BacklogService(this.kernel, this),
      integration: new RepositoryIntegration(this.kernel, this),
      merges: new MergeStep(this.kernel, this),
      agentRuns: new AgentRuns(this.kernel, this),
      gates: new QualityGates(this.kernel, this),
      reviews: new ReviewStep(this.kernel, this),
      design: new DesignReviewStep(this.kernel, this),
      testing: new TestingStep(this.kernel, this),
      validation: new ValidationStep(this.kernel, this),
      scheduler: new Scheduler(this.kernel, this),
    };
    this.decisions = new HumanDecisions(this.kernel, this);
    this.brandVariants = new BrandVariants(this.kernel, this);
    this.view = new SnapshotView(this.kernel, this);
    this.runner = new TaskRunner(this.kernel, this);
    this.lab = new LabBench(this.kernel, this);
    this.kernel.onTaskDone(task => {
      this.parts.backlog.completeTask(task);
      // The screens behind sign-in can be photographed now: their design reviews go on.
      if (task.kind === ROLE_SESSIONS_KIND) this.parts.testing.resumeWaitingTests();
    });
    this.parts.backlog.versionMissingArtifacts();
    this.lab.closeInterrupted();
  }

  get projectId(): string {
    return this.kernel.deps.projectId;
  }

  get isRunning(): boolean {
    return this.parts.scheduler.isRunning;
  }

  /** Runs in progress, of the Factory and of the Agent lab. */
  get activeRunCount(): number {
    return this.kernel.active.size;
  }

  /** Auto: the Factory starts ready tasks itself; Manual: only what a person starts in the Agent lab. */
  get mode(): FactoryMode {
    return this.kernel.deps.store.findProject(this.projectId)?.mode ?? FactoryMode.Auto;
  }

  /**
   * Starts scheduling: interrupted work is recovered, stopped work resumed, then tasks start. In
   * manual mode nothing starts by itself.
   */
  start(): void {
    if (this.mode === FactoryMode.Manual)
      throw new Error('the Factory is in manual mode: switch to Auto to start it');
    if (!this.parts.scheduler.start()) return;
    this.kernel.publish(EventType.FactoryStarted, null, {
      provider: this.kernel.deps.provider.kind,
      models: this.view.listModels(),
    });
    this.parts.scheduler.recoverInterrupted();
    void this.parts.integration.refreshApiTypes();
    void this.parts.integration.refreshProductVariables();
    this.recovery = this.parts.validation.resumeBlockedTasks();
    this.parts.testing.resumeWaitingTests();
    this.scheduleTasks();
  }

  /** Stops scheduling new runs; runs in progress finish normally. */
  pause(): void {
    this.parts.scheduler.pause();
  }

  /** Manual mode pauses the Factory: runs in progress finish, nothing new starts by itself. */
  setMode(mode: FactoryMode): FactoryMode {
    if (!Object.values(FactoryMode).includes(mode))
      throw new Error(`mode must be one of ${Object.values(FactoryMode).join(', ')}`);
    const { store } = this.kernel.deps;
    const record = store.findProject(this.projectId);
    if (!record) throw new Error(`unknown project ${this.projectId}`);
    store.saveProject({ ...record, mode });
    if (mode === FactoryMode.Manual && this.isRunning) {
      this.pause();
      this.kernel.publish(EventType.FactoryPaused, null, {
        reason: 'manual mode: agents start only from the Agent lab',
      });
    }
    return mode;
  }

  // --- the Agent lab: one agent at a time, started by a person -----------------

  describeLab(): LabView {
    return this.lab.describe(this.mode);
  }

  /** Every run of the lab with what it did and cost, and each agent's averages. */
  describeLabAnalytics(): LabAnalytics {
    return this.lab.measure();
  }

  createExperiment(request: NewLabExperimentRequest): LabExperimentView {
    return this.lab.createExperiment(request);
  }

  /** The analyst's drafted task (a Task brief experiment) as an experiment of its own. */
  adoptLabDraft(experimentId: string, request: AdoptDraftRequest): LabExperimentView {
    return this.lab.adoptDraft(experimentId, request);
  }

  startLabStep(experimentId: string, request: LabStepRequest): LabExperimentView {
    return this.lab.startStep(experimentId, request);
  }

  /** The prompt the next agent of an experiment would get: to read it or edit it before it runs. */
  previewLabStep(experimentId: string, request: LabStepRequest): AgentPromptTexts {
    return this.lab.previewStep(experimentId, request);
  }

  /** A review finding the owner judges incorrect becomes a test case of its reviewer. */
  markFindingIncorrect(
    runId: string,
    judged: { readonly index: number; readonly request: IncorrectFindingRequest }
  ): ReviewCase {
    return this.lab.markIncorrect(runId, judged);
  }

  /** What an experiment changed against main, and one file's diff. */
  describeLabCode(experimentId: string): LabCodeView {
    return this.lab.describeCode(experimentId);
  }

  readLabDiff(experimentId: string, path: string): LabFileDiff {
    return this.lab.readDiff(experimentId, path);
  }

  /** The worktree of an experiment, for the Product preview to serve; null before any agent worked. */
  locateLabWorktree(experimentId: string): string | null {
    return this.lab.locateWorktree(this.lab.requireExperiment(experimentId));
  }

  /** Whether an experiment's frontend runs on contract mocks (test mode). */
  isLabTestMode(experimentId: string): boolean {
    return this.lab.isTestMode(experimentId);
  }

  /** What a step's agent was told. */
  readLabPrompt(runId: string): AgentPromptTexts | null {
    return this.lab.readPrompt(runId);
  }

  stopLabStep(experimentId: string): LabExperimentView {
    return this.lab.stop(experimentId);
  }

  /** A person deletes an old experiment of the lab with its runs, worktree and branch. */
  deleteLabExperiment(experimentId: string): void {
    this.lab.remove(experimentId);
  }

  /** Resolves when no step of the lab goes on (tests). */
  waitForLab(): Promise<void> {
    return this.lab.waitUntilIdle();
  }

  /** Resolves when no run is active and nothing more can be scheduled (tests, demos). */
  waitUntilIdle(): Promise<void> {
    return this.recovery.then(() => this.parts.scheduler.waitUntilIdle());
  }

  // --- what a person does --------------------------------------------------------

  /** Applies a human decision once (thesis 3.5.1). */
  decide(taskId: string, decision: HumanDecisionRequest): Task {
    // The variants she asked for land on this brand's branch: the brand is approved once they are in.
    if (decision.kind === HumanDecisionKind.Approve && this.brandVariants.isDrawing(taskId))
      throw new Error(`${taskId}: the designer is still drawing the variants you asked for`);
    return this.decisions.decide(taskId, decision);
  }

  /** A task a person creates in the console (thesis 2.4.2). */
  createTask(request: NewTaskRequest): Task {
    return this.parts.backlog.createTask(request);
  }

  /** Kinds of work a person may give a new task of the role. */
  listKinds(role: AgentRole): string[] {
    return this.parts.backlog.listKinds(role);
  }

  /** The person fixes the effort of a task's own runs, or (null) gives it back to the Factory. */
  setEffort(taskId: string, effort: Effort | null): Task {
    return this.parts.backlog.setEffort(taskId, effort);
  }

  /** The person changes which ready task of a role goes first. */
  setPriority(taskId: string, priority: TaskPriority): Task {
    return this.parts.backlog.setPriority(taskId, priority);
  }

  // --- what a person reads --------------------------------------------------------

  /** What a person decides at a WAITING task (approval card). */
  describeApproval(taskId: string): ApprovalView {
    const task = this.kernel.requireTask(taskId);
    const view = this.view.buildApproval(task, this.decisions.listOpenQuestions(task));
    if (!view.brand) return view;
    const variants = this.brandVariants.list(taskId);
    const photoRules = this.kernel.deps.photoRules?.();
    const brandLook = this.view.readBrandLook(taskId);
    const fontChoice = this.kernel.deps.fontChoice?.();
    return {
      ...view,
      ...(variants.length ? { brandVariants: variants } : {}),
      ...(photoRules ? { photoRules } : {}),
      ...(brandLook ? { brandLook } : {}),
      ...(fontChoice ? { fontChoice } : {}),
    };
  }

  /** The brand card: three variants of one item, drawn by the designer while the brand waits. */
  requestBrandVariants(taskId: string, request: BrandVariantsRequest): Task {
    return this.brandVariants.request(taskId, request);
  }

  /** The brand card: one variant in place of its item. */
  /** Resolves once the variants asked for the brand are drawn or failed (tests, a clean shutdown). */
  settleBrandVariants(taskId: string): Promise<void> {
    return this.brandVariants.settle(taskId);
  }

  chooseBrandVariant(taskId: string, choice: BrandVariantChoice): Task {
    return this.brandVariants.choose(taskId, choice);
  }

  /** The latest review and QA findings of a task, each marked when the person skipped it (run-4). */
  describeReport(taskId: string): ReportItem[] {
    return readTaskReport(this.kernel.requireTask(taskId), this.kernel.deps.store);
  }

  /** The task's change as a merge request shows it: its branch against where it left main (24.11). */
  describeDiff(taskId: string): TaskDiff {
    const task = this.kernel.requireTask(taskId);
    const worktrees = this.kernel.deps.worktrees;
    if (!worktrees) return { available: false, reason: NO_REPOSITORY, rounds: [] };
    const rounds = worktrees.readTaskRounds(task.id, task.pr?.branch ?? null);
    if (!rounds.length) return { available: false, reason: NO_BRANCH, rounds: [] };
    return {
      available: true,
      rounds: rounds.map(({ patch, ...round }) => ({ ...round, files: parseUnifiedDiff(patch) })),
    };
  }

  /** The product's use cases and rules, each linked to its tasks; null without sources (24.11). */
  describeDocs(): ProductDocs | null {
    const { docSources, store } = this.kernel.deps;
    if (!docSources) return null;
    const tasks = store.listTasks(this.projectId);
    const citedBy = new Map(tasks.map(task => [task.id, listCitedRules(task, store)]));
    return buildProductDocs(docSources, this.parts.backlog.readUpstream().specification, {
      tasks,
      citedBy,
    });
  }

  /** Who a person may send the task back to now, with her report (24.11). */
  listRecipients(taskId: string): ReturnRecipient[] {
    return this.decisions.listRecipients(this.kernel.requireTask(taskId));
  }

  /** Every defect QA reported on a task, with its steps and where it stands (24.11). */
  describeBugs(taskId: string): BugReport[] {
    return readBugReports(this.kernel.requireTask(taskId), this.kernel.deps.store);
  }

  buildSnapshot(): ProjectSnapshot {
    return this.view.buildSnapshot(this.isRunning);
  }

  // --- the pipeline --------------------------------------------------------------

  scheduleTasks(): void {
    this.parts.scheduler.scheduleTasks();
  }

  executeTask(task: Task): Promise<void> {
    return this.runner.executeTask(task);
  }

  continueValidation(task: Task, result: AgentResult): Promise<void> {
    return this.runner.resumeValidation(task, result);
  }

  continueTesting(task: Task, runId: string): Promise<void> {
    return this.runner.resumeTesting(task, runId);
  }

  continueAfterEnvironment(task: Task, resumed: EnvironmentResume): Task {
    return this.parts.validation.continueAfterEnvironment(task, resumed);
  }

  continueReview(task: Task, result: AgentResult): Promise<void> {
    return this.runner.resumeReview(task, result);
  }

  retryReview(task: Task, result: AgentResult, cause: string): Task {
    const updated = this.kernel.apply(task, { type: TransitionType.ReviewRetry }, cause);
    void this.runner.resumeReview(updated, result);
    return updated;
  }

  sendBack(task: Task, sent: SentBackWork): Task {
    const updated = this.kernel.apply(
      task,
      { type: TransitionType.SentBack, step: sent.step },
      sent.cause
    );
    if (sent.step === ReturnStep.Review) void this.runner.resumeReview(updated, sent.result);
    else void this.runner.resumeTesting(updated, sent.result.runId);
    return updated;
  }
}
