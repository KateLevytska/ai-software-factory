// The Agent lab's autopilot: a person picks an agent, ticks "+ review" and "+ QA", chooses a
// model and an effort, gives it a task — and the steps follow on their own: the executor, its
// role's reviewer (the executor takes the findings back until the reviewer approves, a bounded
// number of times), then QA on the result. Every step is an ordinary lab step (the same runs,
// worktrees, gates and cost); this module only decides which comes next, from the lab's own
// events. An add-on beside the orchestrator: it uses its public lab API and the event bus.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { FastifyInstance } from 'fastify';
import {
  AgentRole,
  EventType,
  LabBase,
  LabPlanStatus,
  LabStepKind,
  LabVerdict,
  REVIEWER_ROLES,
  RunStatus,
  type FactoryEvent,
  type LabExperimentView,
  type LabPlan,
  type LabPlanView,
  type LabStepRequest,
  type LabView,
  type NewLabExperimentRequest,
  type NewLabRunRequest,
  type NewTaskRequest,
} from '../../../../packages/contracts/src/index.ts';
import type { Factory } from '../composition/factory-builder.ts';
import { REVIEWER_OF, TESTED_ROLES } from '../orchestrator/orchestrator.constants.ts';

const DEFAULT_REWORKS = 2;
const JSON_INDENT = 2;
const STAGE_DONE = 'done';

interface PlanState extends LabPlanView {
  readonly role: AgentRole;
  readonly effort: LabStepRequest['effort'];
  /** The task as written, for the frontend half of a full-stack plan. */
  readonly task?: NewTaskRequest;
}

/** The orchestrator's lab API the autopilot drives. */
export interface LabApi {
  createExperiment(request: NewLabExperimentRequest): LabExperimentView;
  startLabStep(id: string, request: LabStepRequest): LabExperimentView;
  describeLab(): LabView;
}

const describeError = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export class LabAutopilot {
  private readonly getFactory: () => Factory;
  private readonly file: string;
  private plans: Record<string, PlanState>;
  private stop: (() => void) | null = null;

  constructor(getFactory: () => Factory, file: string) {
    this.getFactory = getFactory;
    this.file = file;
    this.plans = existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Record<string, PlanState>) : {};
  }

  /** Call once at start and after every Factory reset. */
  attach(): void {
    this.stop?.();
    this.stop = this.getFactory().bus.subscribe(event => this.follow(event));
  }

  list(): LabPlanView[] {
    return Object.values(this.plans).map(state => this.view(state));
  }

  /** A new experiment with its first step, and the plan that follows it. */
  start(request: NewLabRunRequest): { experiment: LabExperimentView; plan: LabPlanView } {
    const { plan, ...experimentRequest } = request;
    const first = experimentRequest.start;
    if (!first) throw new Error('a plan needs its first agent (start.role)');
    if (plan.fullstack && (!experimentRequest.task || first.role !== AgentRole.BackendAgent))
      throw new Error('a full-stack plan starts with the backend agent on a task written here');
    const model = plan.model ?? first.model ?? null;
    const experiment = this.lab().createExperiment({
      ...experimentRequest,
      start: { ...first, ...(model ? { model } : {}) },
    });
    const state = this.remember(experiment, { plan, model, first, task: experimentRequest.task });
    process.stdout.write(describeStart(state, first.role));
    return { experiment, plan: this.view(state) };
  }

  private remember(
    experiment: LabExperimentView,
    given: { plan: LabPlan; model: string | null; first: LabStepRequest; task?: NewTaskRequest }
  ): PlanState {
    const state: PlanState = {
      ...given.plan,
      model: given.model,
      experimentId: experiment.id,
      status: LabPlanStatus.Running,
      stage: describeStage(given.first.role, experiment.task.role),
      reworks: 0,
      note: null,
      role: given.first.role,
      effort: given.first.effort ?? null,
      ...(given.task ? { task: given.task } : {}),
    };
    this.plans[experiment.id] = state;
    this.save();
    return state;
  }

  stopPlan(id: string): LabPlanView {
    const state = this.plans[id];
    if (!state) throw new Error(`unknown plan ${id}`);
    const stopped = { ...state, status: LabPlanStatus.Stopped, note: 'stopped by the person' };
    this.plans[id] = stopped;
    this.save();
    return this.view(stopped);
  }

  routes(): (app: FastifyInstance) => Promise<void> {
    return async app => {
      app.get('/api/lab/runs', async () => this.list());
      app.post<{ Body: NewLabRunRequest }>('/api/lab/runs', async req => this.start(req.body));
      app.post<{ Params: { id: string } }>('/api/lab/runs/:id/stop', async req => this.stopPlan(req.params.id));
    };
  }

  private lab(): LabApi {
    return this.getFactory().orchestrator;
  }

  private findExperiment(id: string): LabExperimentView | undefined {
    return this.lab().describeLab().experiments.find(experiment => experiment.id === id);
  }

  private view(state: PlanState): LabPlanView {
    const { role: _role, effort: _effort, task: _task, ...view } = state;
    return view;
  }

  private follow(event: FactoryEvent): void {
    if (event.type !== EventType.LabStepFinished || !event.taskId) return;
    const state = this.plans[event.taskId];
    if (!state || state.status !== LabPlanStatus.Running) return;
    try {
      this.advance(state, event);
    } catch (error) {
      this.settle(state, LabPlanStatus.Failed, describeError(error));
    }
  }

  /** What follows the step that just ended, by the plan. */
  private advance(state: PlanState, event: FactoryEvent): void {
    const kind = String(event.data['kind']);
    const status = String(event.data['status']);
    if (status !== RunStatus.Succeeded) {
      this.settle(state, LabPlanStatus.Failed, `${kind} step ${String(event.data['step'])} ${status}`);
      return;
    }
    if (kind === LabStepKind.Execute) this.afterExecute(state, event);
    else if (kind === LabStepKind.Review) this.afterReview(state);
    else this.settle(state, LabPlanStatus.Done, null);
  }

  private afterExecute(state: PlanState, event: FactoryEvent): void {
    if (event.data['gatesPassed'] === false) {
      this.settle(state, LabPlanStatus.Failed, 'the Factory\'s checks of the step failed');
      return;
    }
    const reviewer = this.reviewerOf(state.role);
    if (state.review && reviewer) this.next(state, reviewer, 'review');
    else this.afterReview(state);
  }

  /** Approved (or no review): QA when asked for; changes requested: the executor again, within the limit. */
  private afterReview(state: PlanState): void {
    const experiment = this.findExperiment(state.experimentId);
    const last = experiment?.steps.at(-1);
    if (last?.kind === LabStepKind.Review && last.verdict === LabVerdict.ChangesRequested) this.rework(state);
    else if (state.fullstack && state.task) this.continueWithFrontend(state, state.task);
    else if (state.qa && experiment && wantsQa(state.role, experiment.task.role)) this.next(state, AgentRole.QaAgent, 'qa');
    else this.settle(state, LabPlanStatus.Done, null);
  }

  private rework(state: PlanState): void {
    const limit = state.maxReworks ?? DEFAULT_REWORKS;
    if (state.reworks >= limit) {
      this.settle(state, LabPlanStatus.Done, `the reviewer still asks for changes after ${limit} rework(s)`);
      return;
    }
    const count = state.reworks + 1;
    this.next({ ...state, reworks: count }, state.role, `rework ${count}`);
  }

  /** Full stack: the frontend agent takes the same task on the backend's branch, with the rest of the plan. */
  private continueWithFrontend(state: PlanState, task: NewTaskRequest): void {
    const { fullstack: _fullstack, ...rest } = state;
    const frontend = this.start({
      task: { ...task, role: AgentRole.FrontendAgent, kind: state.fullstack?.frontendKind ?? task.kind },
      base: { kind: LabBase.Experiment, experimentId: state.experimentId },
      start: { role: AgentRole.FrontendAgent, effort: state.effort, model: state.model },
      plan: { review: rest.review, qa: rest.qa, maxReworks: rest.maxReworks, model: rest.model },
    });
    this.plans[state.experimentId] = { ...state, status: LabPlanStatus.Done, stage: STAGE_DONE, note: `continued by the frontend agent in ${frontend.experiment.id}`, continuedIn: frontend.experiment.id };
    this.save();
  }

  private reviewerOf(role: AgentRole): AgentRole | null {
    const quality = this.getFactory().quality;
    const specific = REVIEWER_OF[role];
    if (specific && quality[specific]) return specific;
    if (REVIEWER_ROLES.includes(role)) return null;
    return quality[AgentRole.ReviewAgent] ? AgentRole.ReviewAgent : null;
  }

  private next(state: PlanState, role: AgentRole, stage: string): void {
    process.stdout.write(`lab autopilot: ${state.experimentId} → ${stage} (${role})\n`);
    const updated = { ...state, stage, note: null };
    this.plans[state.experimentId] = updated;
    this.save();
    const request: LabStepRequest = {
      role,
      ...(role === state.role && state.effort ? { effort: state.effort } : {}),
      ...(state.model ? { model: state.model } : {}),
    };
    this.lab().startLabStep(state.experimentId, request);
  }

  private settle(state: PlanState, status: LabPlanStatus, note: string | null): void {
    process.stdout.write(`lab autopilot: ${state.experimentId} ${status}${note ? ` — ${note}` : ''}\n`);
    this.plans[state.experimentId] = { ...state, status, stage: status === LabPlanStatus.Done ? STAGE_DONE : state.stage, note };
    this.save();
  }

  private save(): void {
    mkdirSync(dirname(this.file), { recursive: true });
    writeFileSync(this.file, `${JSON.stringify(this.plans, null, JSON_INDENT)}\n`);
  }
}

const describeStart = (state: PlanState, role: AgentRole): string =>
  `lab autopilot: ${state.experimentId} starts with ${role}${state.review ? ' + review' : ''}${state.qa ? ' + QA' : ''}${state.fullstack ? ' (full stack)' : ''}${state.model ? ` on ${state.model}` : ''}\n`;

/** QA verifies a frontend or backend task; never its own work. */
const wantsQa = (role: AgentRole, taskRole: AgentRole): boolean =>
  TESTED_ROLES.has(taskRole) && role !== AgentRole.QaAgent;

/** The first stage's name, from the first agent: a reviewer reviews, QA verifies, the rest execute. */
function describeStage(role: AgentRole, taskRole: AgentRole): string {
  if (REVIEWER_ROLES.includes(role)) return 'review';
  if (role === AgentRole.QaAgent && TESTED_ROLES.has(taskRole)) return 'qa';
  return 'execute';
}
