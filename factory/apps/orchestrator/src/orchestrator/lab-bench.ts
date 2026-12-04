// Agent lab (owner's request, 21.11): a person starts one agent on one task and adds the next
// agent to the same work (executor, reviewer, QA) to judge each agent by itself. An experiment
// works on its own copy of the task, in a worktree of its own: nothing reaches the backlog, main,
// the pull requests or the run's metrics. The Factory's gates check every step as they check a run.
import {
  AgentRole,
  EventType,
  LAB_PREFIX,
  LabBase,
  LabStepKind,
  REVIEWER_ROLES,
  RunStatus,
  isLabId,
  type AgentPromptTexts,
  type FactoryMode,
  type AdoptDraftRequest,
  type IncorrectFindingRequest,
  type LabBaseChoice,
  type LabCodeView,
  type LabFileDiff,
  type LabAgent,
  type LabAnalytics,
  type LabExperiment,
  type LabExperimentView,
  type LabGates,
  type LabStep,
  type LabStepRequest,
  type LabView,
  type NewLabExperimentRequest,
  type NewTaskRequest,
  type ReviewCase,
  type Run,
  type Task,
} from '../../../../packages/contracts/src/index.ts';
import { existsSync } from 'node:fs';
import { FACTORY_ROOT } from '../composition/factory-root.ts';
import { isEffort } from '../domain/effort.ts';
import { buildAgentAnalytics, describeStepOutcomes } from '../reports/lab-analytics.ts';
import { buildRunAnalytics, groupEventsByRun } from '../reports/run-analytics.ts';
import { buildBranchName, type TaskWorkspace } from '../runtime/worktrees.ts';
import type { AgentRunOutcome } from './agent-runs.ts';
import { LabPlanner, NOTHING_TO_REVIEW, type StepCheck, type StepDraft } from './lab-planner.ts';
import { isBriefTask, readDraft } from './lab-drafts.ts';
import { buildReviewReports } from './lab-reviews.ts';
import { LabWorkspaces } from './lab-workspaces.ts';
import {
  LAB_PROJECT_SUFFIX,
  allocateExperimentId,
  buildStepRunId,
  canTakeTask,
  chooseStepKind,
  countFindings,
  readVerdict,
  reviewsQaTests,
  summarizeGates,
} from './lab-rules.ts';
import { OrchestratorPart, type Pipeline } from './orchestrator-part.ts';
import type { TaskKernel } from './task-kernel.ts';

const STOPPED_BY_HUMAN = 'stopped by a human';
const INTERRUPTED = 'interrupted by a restart';
const NO_PREVIEW = 'the agent provider cannot show a prompt before the run';

/** A step going on: what a person's stop cancels, and when it is over. */
interface LabWork {
  readonly controller: AbortController;
  readonly done: Promise<void>;
}

/** A step as it runs: its record, its draft, and its cancellation. */
interface StepWork {
  readonly step: LabStep;
  readonly draft: StepDraft;
  readonly controller: AbortController;
}

/** What a step ended with: the agent's result (or why there is none) and the gates of its output. */
interface StepOutcome extends AgentRunOutcome {
  readonly gates: LabGates | null;
}

const describeError = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);
const isRun = (run: Run | undefined): run is Run => run !== undefined;
const isReviewer = (role: AgentRole): boolean => REVIEWER_ROLES.includes(role);
/** A frontend experiment whose code starts off main (the skeleton or another experiment). */
const isOffMainFrontend = (experiment: LabExperiment): boolean =>
  experiment.task.role === AgentRole.FrontendAgent &&
  (experiment.base?.kind ?? LabBase.Main) !== LabBase.Main;

export class LabBench extends OrchestratorPart {
  private readonly working = new Map<string, LabWork>();
  private readonly planner: LabPlanner;
  private readonly workspaces: LabWorkspaces | null;

  constructor(kernel: TaskKernel, pipeline: Pipeline) {
    super(kernel, pipeline);
    this.planner = new LabPlanner(kernel, pipeline);
    const { worktrees, projectId } = this.deps;
    this.workspaces = worktrees
      ? new LabWorkspaces({ worktrees, factoryRoot: FACTORY_ROOT, projectId })
      : null;
  }

  /** The lab as the console reads it: the mode, the agents with their tasks, every experiment. */
  describe(mode: FactoryMode): LabView {
    const experiments = this.store.listLabExperiments();
    return {
      mode,
      agents: this.listAgents(),
      experiments: experiments.map(experiment => this.buildView(experiment)),
      analytics: this.measure(experiments),
      reviewCases: this.listReviewCases(),
    };
  }

  /**
   * The owner judges a review finding incorrect: it becomes an open test case of its reviewer,
   * which the reviewer reads in its context until the case is fixed.
   */
  markIncorrect(
    runId: string,
    judged: { readonly index: number; readonly request: IncorrectFindingRequest }
  ): ReviewCase {
    const cases = this.deps.reviewerCases;
    if (!cases) throw new Error('reviewer test cases need the Factory folder');
    const { experiment, step } = this.findReviewStep(runId);
    const finding = this.store.findResult(runId)?.review?.findings[judged.index];
    if (!finding) throw new Error(`${runId} has no finding #${judged.index}`);
    return cases.add(step.role, {
      ...finding,
      reason: judged.request.reason ?? '',
      runId,
      finding: judged.index,
      task: experiment.sourceTaskId
        ? `${experiment.id}, copy of ${experiment.sourceTaskId}`
        : experiment.id,
    });
  }

  /** Every run of the lab with what it did and cost, and each agent's averages. */
  measure(experiments = this.store.listLabExperiments()): LabAnalytics {
    const events = groupEventsByRun(this.store.listEventsOfTasks(`${LAB_PREFIX}-`));
    const now = Date.now();
    const runs = experiments.flatMap(experiment =>
      experiment.steps.flatMap(step => {
        const run = this.store.run(step.runId);
        return run
          ? [buildRunAnalytics(run, { events: events.get(run.id) ?? [], step: step.index, now })]
          : [];
      })
    );
    return { runs, agents: buildAgentAnalytics(runs, describeStepOutcomes(experiments)) };
  }

  /** A new experiment: a copy of a backlog task, or a task the person writes for one agent. */
  createExperiment(request: NewLabExperimentRequest, draftedBy?: string): LabExperimentView {
    const ids = this.store.listLabExperiments().map(experiment => experiment.id);
    const id = allocateExperimentId(ids);
    const task = this.copyTask(request, id);
    const written = Boolean(request.task);
    const experiment: LabExperiment = {
      id,
      sourceTaskId: written ? null : (request.sourceTaskId ?? null),
      task,
      base: this.checkBase(request.base ?? { kind: written ? LabBase.Skeleton : LabBase.Main }),
      ...(draftedBy ? { draftedBy } : {}),
      branch: null,
      createdAt: new Date().toISOString(),
      steps: [],
    };
    this.store.saveTask(task);
    this.store.saveLabExperiment(experiment);
    if (request.start) return this.startStep(id, request.start);
    return this.buildView(experiment);
  }

  /** The analyst's drafted task runs as an experiment of its own, on the code base the person chose. */
  adoptDraft(id: string, request: AdoptDraftRequest): LabExperimentView {
    const draft = this.findDraft(this.requireExperiment(id));
    if (!draft) throw new Error(`${id} has no drafted task yet: run the product analyst first`);
    return this.createExperiment(
      { task: draft, base: request.base, ...(request.start ? { start: request.start } : {}) },
      id
    );
  }

  /** Starts the next agent on the experiment's task; the step goes on in the background. */
  startStep(id: string, request: LabStepRequest): LabExperimentView {
    const experiment = this.requireExperiment(id);
    if (this.working.has(id)) throw new Error(`${id} has a step going on: wait for it or stop it`);
    const draft = this.draftStep(experiment, request);
    const step: LabStep = {
      index: draft.index,
      role: draft.role,
      kind: draft.kind,
      runId: draft.runId,
      status: RunStatus.Running,
      startedAt: new Date().toISOString(),
      endedAt: null,
      summary: null,
      gates: null,
      verdict: null,
      findings: null,
      feedback: draft.feedback,
      promptEdited: Boolean(request.prompt),
    };
    this.begin(this.saveStep(experiment, step), {
      step,
      draft,
      controller: new AbortController(),
    });
    return this.buildView(this.requireExperiment(id));
  }

  /** The prompt the next agent would get, before it runs: to read it or edit it. */
  previewStep(id: string, request: LabStepRequest): AgentPromptTexts {
    const experiment = this.requireExperiment(id);
    const draft = this.draftStep(experiment, {
      role: request.role,
      effort: request.effort ?? null,
    });
    const plan = this.planner.plan(experiment, draft, this.findWorkspace(experiment));
    const prompt = this.parts.agentRuns.previewPrompt(plan.spec);
    if (!prompt) throw new Error(NO_PREVIEW);
    return prompt;
  }

  /** What a step's agent was told; null before its prompt was built (or before this was recorded). */
  readPrompt(runId: string): AgentPromptTexts | null {
    if (!isLabId(runId)) throw new Error(`unknown experiment run ${runId}`);
    return this.store.findRunPrompt(runId) ?? null;
  }

  /** The experiment and its review step of a run id. */
  private findReviewStep(runId: string): { experiment: LabExperiment; step: LabStep } {
    for (const experiment of this.store.listLabExperiments()) {
      const step = experiment.steps.find(candidate => candidate.runId === runId);
      if (step?.kind === LabStepKind.Review) return { experiment, step };
    }
    throw new Error(`unknown experiment run ${runId}: only a review's findings can be judged`);
  }

  /** What the experiment's executors changed against main (its branch, uncommitted work too). */
  describeCode(id: string): LabCodeView {
    const experiment = this.requireExperiment(id);
    const root = this.locateWorktree(experiment);
    return {
      branch: experiment.branch,
      changes: root ? (this.deps.worktrees?.readBranchChanges(root) ?? null) : null,
    };
  }

  /** One changed file of the experiment against main; only files the branch changed. */
  readDiff(id: string, path: string): LabFileDiff {
    const changed = this.describeCode(id).changes?.files.some(file => file.path === path);
    const root = this.locateWorktree(this.requireExperiment(id));
    if (!changed || !root || !this.deps.worktrees)
      throw new Error(`${path} is not a file ${id} changed`);
    return { path, diff: this.deps.worktrees.readFileDiff(root, path) };
  }

  /** Whether the experiment's frontend task runs on contract mocks (its backend is not done). */
  isTestMode(id: string): boolean {
    const experiment = this.requireExperiment(id);
    return (
      this.planner.readInTestMode(this.kernel.requireTask(id), experiment).testMode !== undefined
    );
  }

  /** The experiment's worktree once an agent worked in it; null before (or without worktrees). */
  locateWorktree(experiment: LabExperiment): string | null {
    const root = this.findWorkspace(experiment)?.root;
    return root && existsSync(root) ? root : null;
  }

  /** A person stops the step going on; its run ends as stopped. */
  stop(id: string): LabExperimentView {
    this.working.get(id)?.controller.abort(STOPPED_BY_HUMAN);
    return this.buildView(this.requireExperiment(id));
  }

  /**
   * A person deletes an experiment: its record, task and runs, its worktree and branch. Not while a
   * step goes on, nor while an experiment that starts from its code has not run yet.
   */
  remove(id: string): void {
    const experiment = this.requireExperiment(id);
    if (this.working.has(id)) throw new Error(`${id} has a step going on: stop it first`);
    const waiting = this.store
      .listLabExperiments()
      .find(other => other.base?.experimentId === id && !other.steps.length);
    if (waiting)
      throw new Error(
        `${waiting.id} starts from the code of ${id} and has not run yet: delete ${waiting.id} first`
      );
    this.deps.worktrees?.remove(experiment.task);
    this.store.deleteLabExperiment(id);
  }

  /** Resolves when no step goes on (tests). */
  async waitUntilIdle(): Promise<void> {
    await Promise.all([...this.working.values()].map(work => work.done));
  }

  /** Steps a previous process left going on are over: their runs end as failed. */
  closeInterrupted(): void {
    for (const experiment of this.store.listLabExperiments()) {
      const step = experiment.steps.at(-1);
      if (step?.status !== RunStatus.Running || this.working.has(experiment.id)) continue;
      this.closeRun(step.runId);
      this.saveStep(experiment, {
        ...step,
        status: RunStatus.Failed,
        endedAt: new Date().toISOString(),
        summary: INTERRUPTED,
      });
    }
  }

  /** The experiment, which the product view and the review cases read too. */
  requireExperiment(id: string): LabExperiment {
    const experiment = this.store.findLabExperiment(id);
    if (!experiment) throw new Error(`unknown experiment ${id}`);
    return experiment;
  }

  /** Where the experiment's worktree is (or will be); null without worktrees. */
  findWorkspace(experiment: LabExperiment): TaskWorkspace | null {
    const worktrees = this.deps.worktrees;
    return worktrees
      ? {
          root: worktrees.findWorktreePath(experiment.task),
          branch: buildBranchName(experiment.task),
          base: null,
          note: null,
        }
      : null;
  }

  // --- what the console reads ------------------------------------------------------

  private listAgents(): LabAgent[] {
    const { provider, quality } = this.deps;
    const tasks = this.store.listTasks(this.deps.projectId);
    return (Object.keys(quality) as AgentRole[]).map(role => ({
      role,
      model: provider.chooseModel?.(role) ?? provider.model,
      kinds: isReviewer(role) ? [] : this.parts.backlog.listKinds(role),
      taskIds: tasks.filter(task => canTakeTask(role, task)).map(task => task.id),
    }));
  }

  private buildView(experiment: LabExperiment): LabExperimentView {
    const task = this.store.findTask(experiment.id) ?? experiment.task;
    const roles = Object.keys(this.deps.quality) as AgentRole[];
    return {
      ...experiment,
      task,
      runs: experiment.steps.map(step => this.store.run(step.runId)).filter(isRun),
      running: this.working.has(experiment.id),
      eligible: roles.filter(role => canTakeTask(role, task)),
      testMode: this.planner.readInTestMode(task, experiment).testMode !== undefined,
      draft: this.findDraft(experiment),
      reports: buildReviewReports(experiment, {
        findResult: runId => this.store.findResult(runId),
        listCases: step => this.deps.reviewerCases?.list(step.role) ?? [],
      }),
    };
  }

  /** Each enabled reviewer's test cases and where its file is. */
  private listReviewCases(): LabView['reviewCases'] {
    const cases = this.deps.reviewerCases;
    if (!cases) return [];
    return (Object.keys(this.deps.quality) as AgentRole[])
      .filter(isReviewer)
      .map(role => ({ role, file: cases.locate(role), cases: cases.list(role) }));
  }

  // --- an experiment and its steps -------------------------------------------------

  /** The experiment's own copy of the task: outside the backlog, with no history of its own yet. */
  private copyTask(request: NewLabExperimentRequest, id: string): Task {
    const where = { id, projectId: `${this.deps.projectId}${LAB_PROJECT_SUFFIX}` };
    if (request.task)
      return this.parts.backlog.describeNewTask({ ...request.task, dependsOn: [] }, where);
    const source = this.kernel.requireTask(request.sourceTaskId ?? '');
    if (isLabId(source.id))
      throw new Error('an experiment copies a backlog task, not another experiment');
    const { pr: _pr, questions: _questions, effort: _effort, ...rest } = source;
    return {
      ...rest,
      ...where,
      title: `${source.id} · ${source.title}`,
      attempt: 0,
      reworks: 0,
      reworksBy: {},
      followUpsBy: {},
      designFixes: 0,
      waitingFor: null,
      lastReason: null,
      blockedReason: null,
      updatedAt: new Date().toISOString(),
    };
  }

  /** The next step as the person asked for it, checked: who, what kind, its run id, its feedback. */
  private draftStep(experiment: LabExperiment, request: LabStepRequest): StepDraft {
    const task = this.kernel.requireTask(experiment.id);
    this.assertCanTake(experiment, { task, request });
    const kind = chooseStepKind(request.role, task);
    const index = experiment.steps.length + 1;
    const ofQa = reviewsQaTests(request.role, task);
    const executions = experiment.steps.filter(step => step.kind === LabStepKind.Execute).length;
    return {
      index,
      role: request.role,
      kind,
      runId: buildStepRunId(experiment.id, { index, kind, ofQa }),
      feedback: kind === LabStepKind.Execute ? this.planner.collectFeedback(experiment) : null,
      request,
      attempt: executions + 1,
    };
  }

  private assertCanTake(
    experiment: LabExperiment,
    asked: { readonly task: Task; readonly request: LabStepRequest }
  ): void {
    const { task, request } = asked;
    if (!this.deps.quality[request.role])
      throw new Error(`${request.role} is not an agent of this project`);
    if (!canTakeTask(request.role, task))
      throw new Error(`${request.role} does not work on ${task.role} tasks`);
    if (request.effort && !isEffort(request.effort))
      throw new Error(`unknown effort ${String(request.effort)}`);
    if (isReviewer(request.role) && !this.planner.findReviewTarget(experiment, request.role))
      throw new Error(NOTHING_TO_REVIEW);
  }

  /** Records the step and runs it in the background; the experiment is busy until it ends. */
  private begin(experiment: LabExperiment, work: StepWork): void {
    const { id } = experiment;
    this.kernel.active.set(id, { runId: work.step.runId, controller: work.controller, role: null });
    const done = this.runStep(experiment, work).finally(() => this.finishWork(id));
    this.working.set(id, { controller: work.controller, done });
  }

  private finishWork(id: string): void {
    this.working.delete(id);
    this.kernel.active.delete(id);
    this.kernel.wakeRoleWaiters();
  }

  private async runStep(experiment: LabExperiment, work: StepWork): Promise<void> {
    let outcome: StepOutcome;
    try {
      outcome = await this.performStep(experiment, work);
    } catch (error) {
      outcome = { result: null, failure: describeError(error), gates: null };
    }
    this.recordOutcome(experiment.id, { step: work.step, outcome });
  }

  /** The step's worktree, its plan, the agent's run, then the gates of its output. */
  private async performStep(experiment: LabExperiment, work: StepWork): Promise<StepOutcome> {
    const workspace = await this.refreshApiTypes(
      experiment,
      this.prepareWorkspace(experiment, work.step.kind)
    );
    const plan = this.planner.plan(experiment, work.draft, workspace);
    if (plan.task) this.store.saveTask(plan.task);
    const outcome = await this.parts.agentRuns.runAgent({
      ...plan.spec,
      controller: work.controller,
    });
    return this.checkOutput(outcome, {
      check: plan.check,
      runId: work.step.runId,
      signal: work.controller.signal,
      workspace,
    });
  }

  private recordOutcome(id: string, ended: { step: LabStep; outcome: StepOutcome }): void {
    const { step, outcome } = ended;
    const run = this.store.run(step.runId);
    const status = !run || run.status === RunStatus.Running ? RunStatus.Failed : run.status;
    const finished: LabStep = {
      ...step,
      status,
      endedAt: new Date().toISOString(),
      summary: outcome.result?.summary ?? outcome.failure,
      gates: outcome.gates,
      verdict: readVerdict(outcome.result),
      findings: countFindings(outcome.result),
    };
    this.closeRun(step.runId);
    const experiment = this.saveStep(this.requireExperiment(id), finished);
    this.kernel.publishEvent({
      type: EventType.LabStepFinished,
      taskId: experiment.id,
      runId: step.runId,
      data: {
        step: step.index,
        role: step.role,
        kind: step.kind,
        status,
        gatesPassed: finished.gates?.passed ?? null,
        verdict: finished.verdict,
      },
    });
  }

  /** A run that never ended (the process stopped, or the step failed before the agent did). */
  private closeRun(runId: string): void {
    const run = this.store.run(runId);
    if (run?.status !== RunStatus.Running) return;
    this.store.saveRun({ ...run, status: RunStatus.Failed, endedAt: new Date().toISOString() });
  }

  private saveStep(experiment: LabExperiment, step: LabStep): LabExperiment {
    const others = experiment.steps.filter(existing => existing.index !== step.index);
    const steps = [...others, step].sort((left, right) => left.index - right.index);
    const updated = { ...experiment, steps };
    this.store.saveLabExperiment(updated);
    return updated;
  }

  /** The Factory's gates on a step's output, as on a run's; QA's and executors' files are committed. */
  private async checkOutput(
    outcome: AgentRunOutcome,
    checked: {
      readonly check: StepCheck;
      readonly runId: string;
      readonly signal: AbortSignal;
      readonly workspace: TaskWorkspace | null;
    }
  ): Promise<StepOutcome> {
    const { result } = outcome;
    const { check, runId } = checked;
    if (!result) return { ...outcome, gates: null };
    const workspace = check.writes ? checked.workspace : null;
    if (workspace)
      this.parts.integration.commitRun(this.kernel.requireTask(check.task.id), {
        workspace,
        runId,
        result,
      });
    this.store.saveResult(result);
    const report = await this.parts.gates.evaluate(
      {
        role: check.role,
        request: {
          task: check.task,
          runId,
          result,
          ...(check.related ? { related: check.related } : {}),
          ...(check.reviewOf ? { reviewOf: check.reviewOf } : {}),
        },
        signal: checked.signal,
        workspace,
      },
      this.parts.backlog.readUpstream()
    );
    return { ...outcome, gates: summarizeGates(report) };
  }

  /**
   * The experiment's worktree. It starts from main; an experiment that first reviews or verifies
   * a backlog task's unmerged work starts from that task's branch.
   */
  private prepareWorkspace(experiment: LabExperiment, kind: LabStepKind): TaskWorkspace | null {
    if (!this.workspaces) return null;
    const reviewFrom = this.chooseBase(experiment, kind);
    const workspace = this.workspaces.prepare(experiment, {
      ...(reviewFrom ? { reviewFrom } : {}),
      baseBranch: baseId => this.store.findLabExperiment(baseId)?.branch ?? null,
    });
    const stored = this.requireExperiment(experiment.id);
    if (stored.branch !== workspace.branch)
      this.store.saveLabExperiment({ ...stored, branch: workspace.branch });
    return workspace;
  }

  /**
   * A frontend experiment off main (skeleton or another experiment) has no merge of main to bring
   * its API types: the Factory generates them from the branch's own contract, which the
   * architect's experiment may have changed. A failure is told to the agent.
   */
  private async refreshApiTypes(
    experiment: LabExperiment,
    workspace: TaskWorkspace | null
  ): Promise<TaskWorkspace | null> {
    const refreshIn = this.deps.apiTypes?.refreshIn?.bind(this.deps.apiTypes);
    if (!workspace || !refreshIn || !isOffMainFrontend(experiment)) return workspace;
    const outcome = await refreshIn(workspace.root).catch((error: unknown) => ({
      error: describeError(error),
    }));
    if (!outcome || !('error' in outcome)) return workspace;
    const failure = `The API types could not be generated from your branch's contract: ${outcome.error}`;
    return { ...workspace, note: [workspace.note, failure].filter(Boolean).join('\n\n') };
  }

  private chooseBase(experiment: LabExperiment, kind: LabStepKind): string | undefined {
    const source = experiment.sourceTaskId ? this.store.findTask(experiment.sourceTaskId) : null;
    if (kind === LabStepKind.Execute || !source) return undefined;
    const branch = buildBranchName(source);
    return this.deps.worktrees?.hasBranch(branch) ? branch : undefined;
  }

  /** The task the analyst's last finished step drafted (a Task brief experiment); null otherwise. */
  private findDraft(experiment: LabExperiment): NewTaskRequest | null {
    if (!isBriefTask(experiment.task)) return null;
    const drafts = experiment.steps
      .filter(step => step.status === RunStatus.Succeeded)
      .map(step => readDraft(this.store.findResult(step.runId)))
      .filter(draft => draft !== null);
    return drafts.at(-1) ?? null;
  }

  /** A base that names an experiment needs one that exists. */
  private checkBase(base: LabBaseChoice): LabBaseChoice {
    if (base.kind !== LabBase.Experiment) return { kind: base.kind };
    if (!base.experimentId || !this.store.findLabExperiment(base.experimentId))
      throw new Error(`unknown experiment ${base.experimentId ?? '(none)'} to start from`);
    return { kind: base.kind, experimentId: base.experimentId };
  }
}
