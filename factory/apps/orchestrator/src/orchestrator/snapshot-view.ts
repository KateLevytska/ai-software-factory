// What the console reads (thesis 3.6): the project with its totals, limits and timing, every task
// and run, and the approval card of a waiting task.
import {
  EventType,
  HumanDecisionKind,
  RepositoryMode,
  TaskState,
  isLabId,
  type AgentRole,
  type ApprovalView,
  type BrandLook,
  type ProjectSnapshot,
  type ProjectSummary,
  type Run,
  type Task,
} from '../../../../packages/contracts/src/index.ts';
import { buildApprovalView } from '../reports/approval-view.ts';
import { buildTimings } from '../reports/task-timings.ts';
import { addUsage, ZERO_USAGE } from '../runtime/pricing.ts';
import { ALL_EVENTS } from './orchestrator.constants.ts';
import { OrchestratorPart } from './orchestrator-part.ts';
import { readBrandAsChosen } from './brand-variants.ts';

/** Causes of a rework that count as automatic reworks (not a person's correction). */
const AUTOMATIC_REWORK_CAUSES: ReadonlySet<string> = new Set(['quality', 'review', 'qa']);
/** Precision of the project's cost in USD: 4 digits. */
const COST_PRECISION = 10_000;
const CREATED_BY_HUMAN = 'human';

export class SnapshotView extends OrchestratorPart {
  /** The model each enabled role runs on. */
  listModels(): Partial<Record<AgentRole, string>> {
    const { provider, quality } = this.deps;
    const roles = Object.keys(quality) as AgentRole[];
    return Object.fromEntries(
      roles.map(role => [role, provider.chooseModel?.(role) ?? provider.model])
    );
  }

  /**
   * The approval card of a waiting task, with the questions it asks now. A brand shows as her
   * approval writes it: the designer's last brand with every decision she made on the card in
   * place (final audit: after a rework the card showed the designer's colour, the approval hers).
   */
  buildApproval(task: Task, questions: ApprovalView['questions']): ApprovalView {
    const result = this.store.findLatestResult(task.id);
    const brand = readBrandAsChosen(this.store, task.id);
    return {
      ...buildApprovalView(task, result && brand ? { ...result, brand } : result),
      questions,
    };
  }

  /** The look the brand card shows: the one she chose on it, else the product's now. */
  readBrandLook(taskId: string): BrandLook | undefined {
    return readBrandAsChosen(this.store, taskId)?.look ?? this.deps.brandLook?.();
  }

  buildSnapshot(running: boolean): ProjectSnapshot {
    const record = this.store.findProject(this.deps.projectId);
    if (!record) throw new Error(`unknown project ${this.deps.projectId}`);
    const tasks = this.store.listTasks(this.deps.projectId);
    // Runs of the Agent lab are experiments, not the backlog's work: the lab shows them.
    const runs = this.store.listRuns().filter(run => !isLabId(run.taskId));
    const times = buildTimings({ tasks, runs, events: this.store.listEventsAfter(0, ALL_EVENTS) });
    return {
      project: {
        ...record,
        // The product's name from its one home, so a rename on the brand card shows here.
        name: this.deps.productName?.() ?? record.id,
        running,
        totals: this.countTotals(tasks, runs),
        limits: this.listReworkLimits(),
        concurrency: {
          total: this.deps.policy.concurrency,
          perRole: this.deps.policy.perRole ?? 1,
        },
        repository: this.describeRepository(),
        timing: times.project,
      },
      tasks,
      runs,
      timing: times.tasks,
      lastEventSeq: this.store.readLastEventSeq(),
    };
  }

  private countTotals(tasks: readonly Task[], runs: readonly Run[]): ProjectSummary['totals'] {
    const usage = runs.reduce((sum, run) => addUsage(sum, run.usage), ZERO_USAGE);
    const cost = runs.reduce((sum, run) => sum + run.costUsd, 0);
    return {
      tasks: tasks.length,
      done: tasks.filter(task => task.state === TaskState.Done).length,
      runs: runs.length,
      reworks: this.store.countEvents(
        EventType.TaskStateChanged,
        data =>
          data['to'] === TaskState.Rework && AUTOMATIC_REWORK_CAUSES.has(String(data['cause']))
      ),
      interventions: this.store.countEvents(
        EventType.HumanDecision,
        data => data['planned'] === false
      ),
      approvals: this.store.countEvents(
        EventType.HumanDecision,
        data => data['kind'] === HumanDecisionKind.Approve
      ),
      answers: this.store.listDecisions().length,
      manualTasks: tasks.filter(task => task.createdBy === CREATED_BY_HUMAN).length,
      inputTokens: usage.input + usage.cacheRead + usage.cacheWrite,
      outputTokens: usage.output,
      costUsd: Math.round(cost * COST_PRECISION) / COST_PRECISION,
    };
  }

  private listReworkLimits(): Partial<Record<AgentRole, number>> {
    const roles = Object.keys(this.deps.quality) as AgentRole[];
    return Object.fromEntries(
      roles.map(role => [role, this.kernel.getTransitionPolicy(role).maxAutoRework])
    );
  }

  private describeRepository(): ProjectSummary['repository'] {
    const { pullRequests, worktrees, repository } = this.deps;
    if (!pullRequests)
      return { mode: worktrees || repository ? RepositoryMode.Local : RepositoryMode.None };
    return { mode: pullRequests.mode, ...(pullRequests.url ? { url: pullRequests.url } : {}) };
  }
}
