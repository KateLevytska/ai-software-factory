import type { ProjectSummary, Run, Task } from '@contracts';
import { AGENT_ROLE_PRESENTATION } from '@shared/models/agent-role.constants';
import { TASK_STANDING_TEXT as TEXT } from '@shared/models/task-standing.constants';
import type { ActiveRun, TaskHold, TaskStanding } from '@shared/models/task-standing.model';
import { describeState, MERGED_STATES } from '@shared/models/task-state.constants';
import { RunStatus, TaskState, RunPurpose } from '@contracts';

/** What a task's standing is read from: every task, every run and the project's limits. */
export interface StandingContext {
  readonly tasks: readonly Task[];
  readonly runs: readonly Run[];
  readonly project: Pick<ProjectSummary, 'running' | 'limits' | 'concurrency'>;
}

/** The running runs instead of all of them: what holds a task back. */
type HoldContext = Omit<StandingContext, 'runs'> & { readonly running: readonly Run[] };

const ACTIVE_LABEL: Readonly<Record<NonNullable<Run['purpose']>, string>> = {
  [RunPurpose.Task]: TEXT.working,
  [RunPurpose.Review]: TEXT.reviewing,
  [RunPurpose.QaReview]: TEXT.reviewing,
  [RunPurpose.Qa]: TEXT.testing,
  [RunPurpose.Merge]: TEXT.merging,
  [RunPurpose.DesignReview]: TEXT.designReviewing,
  [RunPurpose.BrandVariants]: TEXT.drawingVariants,
};

/** Why a task that is not DONE and has no run is not being worked on. */
function findHold(task: Task, context: HoldContext): TaskHold | null {
  if (task.state === TaskState.Created) return findWaitingFor(task, context.tasks);
  if (task.state !== TaskState.Open && task.state !== TaskState.Rework) return null;
  const label = task.state === TaskState.Rework ? TEXT.reworkQueued : TEXT.queued;
  return { label, detail: describeQueue(task, context) };
}

/** A task in the backlog waits for its dependencies that are not merged yet. */
function findWaitingFor(task: Task, tasks: readonly Task[]): TaskHold | null {
  const open = task.dependsOn
    .map(id => tasks.find(other => other.id === id))
    .filter((dependency): dependency is Task => dependency !== undefined)
    .filter(dependency => !MERGED_STATES.has(dependency.state));
  if (!open.length) return null;
  const described = open.map(
    dependency => `${dependency.id} · ${dependency.title} (${describeState(dependency.state)})`
  );
  return {
    label: `${TEXT.blockedBy} ${open.map(dependency => dependency.id).join(', ')}`,
    detail: `${TEXT.waitsFor} ${described.join('; ')}`,
  };
}

/** Why an open task has not started: the factory is paused, its role or every slot is busy. */
function describeQueue(task: Task, { running, project }: HoldContext): string {
  if (!project.running) return TEXT.paused;
  // An agent of the role at work holds its slot; a task of the role in review or QA does not (case 63).
  const sameRole = running.filter(run => run.role === task.role);
  if (sameRole.length >= (project.concurrency?.perRole ?? 1)) {
    const busy = [...new Set(sameRole.map(run => run.taskId))].join(', ');
    return `${AGENT_ROLE_PRESENTATION[task.role].label}: ${TEXT.roleBusy} ${busy}`;
  }
  const busyTasks = new Set(running.map(run => run.taskId)).size;
  if (project.concurrency && busyTasks >= project.concurrency.total) return TEXT.slotBusy;
  return TEXT.starting;
}

/** The run that works on the task now, if any. */
function findActiveRun(task: Task, running: readonly Run[]): ActiveRun | null {
  const current = [...running].reverse().find(run => run.taskId === task.id);
  if (!current) return null;
  return {
    runId: current.id,
    role: current.role,
    label: ACTIVE_LABEL[current.purpose ?? RunPurpose.Task],
    since: current.startedAt,
  };
}

/**
 * Automatic reworks left before the nearest stop: each check has its own limit (W-1), so the check
 * that spent the most decides. A task stored before the per-check counts falls back to its total,
 * and one stored before any count to its attempts.
 */
function countReworksLeft(task: Task, limit: number): number {
  const byCheck = Object.values(task.reworksBy ?? {});
  const used = byCheck.length
    ? Math.max(...byCheck)
    : (task.reworks ?? Math.max(1, task.attempt) - 1);
  return Math.max(0, limit - used);
}

/**
 * Where a task stands (board card, task page): the run that works on it now, or
 * why nobody does, and its counters — runs, automatic reworks left, handbacks.
 */
export function describeTaskStanding(task: Task, context: StandingContext): TaskStanding {
  const { tasks, runs, project } = context;
  const running = runs.filter(run => run.status === RunStatus.Running);
  const active = findActiveRun(task, running);
  const own = runs.filter(
    run => run.taskId === task.id && (run.purpose ?? RunPurpose.Task) === RunPurpose.Task
  ).length;
  const reworksLeft = countReworksLeft(task, project.limits?.[task.role] ?? 2);
  const counters = [
    own ? `${TEXT.run} ${own}` : TEXT.noRuns,
    ...(own && task.state !== TaskState.Done ? [`${reworksLeft} ${TEXT.reworksLeft}`] : []),
    ...(task.handbacks ? [`${task.handbacks} ${TEXT.handbacks}`] : []),
  ].join(' · ');
  return {
    hold: active ? null : findHold(task, { tasks, running, project }),
    active,
    runs: own,
    reworksLeft,
    counters,
  };
}
