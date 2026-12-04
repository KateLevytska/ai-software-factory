// The time a task took and where it went (thesis 3.8): the agents' runs, the Factory's checks
// and the waits for a person, from the runs and the event log.
import {
  EventType,
  measureWorkTime,
  TaskState,
  type AgentRole,
  type FactoryEvent,
  type ProjectTiming,
  type Run,
  type Task,
  type TaskTiming,
} from '../../../../packages/contracts/src/index.ts';

/** States in which a task waits for a person. */
const WAITING_FOR_PERSON: ReadonlySet<string> = new Set([TaskState.Waiting, TaskState.Blocked]);

/** Milliseconds measureBetween two ISO times; never negative. */
const measureBetween = (from: string, to: string): number =>
  Math.max(0, Date.parse(to) - Date.parse(from));

/** A run's duration; one that still goes on counts until now. */
const measureRun = (run: Run, now: string): number =>
  measureBetween(run.startedAt, run.endedAt ?? now);

/** Adds an amount to a total kept per key. */
function addToTotal<Key>(totals: Map<Key, number>, key: Key, amount: number): void {
  totals.set(key, (totals.get(key) ?? 0) + amount);
}

/** What the event log says about time: checks, waits for a person, when tasks finished. */
class EventTimeline {
  readonly checks = new Map<string, number>();
  readonly human = new Map<string, number>();
  readonly doneAt = new Map<string, string>();
  private firstStart: string | null = null;
  private readonly waitingSince = new Map<string, string>();

  constructor(events: readonly FactoryEvent[], now: string) {
    for (const event of events) this.readEvent(event);
    for (const [taskId, since] of this.waitingSince)
      addToTotal(this.human, taskId, measureBetween(since, now));
  }

  /** When the factory first started; null before that. */
  get startedAt(): string | null {
    return this.firstStart;
  }

  private readEvent(event: FactoryEvent): void {
    if (event.type === EventType.FactoryStarted) this.firstStart ??= event.ts;
    if (!event.taskId) return;
    if (event.type === EventType.QualityCheck)
      addToTotal(this.checks, event.taskId, Number(event.data['durationMs'] ?? 0));
    if (event.type === EventType.TaskStateChanged)
      this.recordStateChange(event.taskId, String(event.data['to']), event.ts);
  }

  /** A wait for a person ends with any change of state; DONE is remembered until it is undone. */
  private recordStateChange(taskId: string, to: string, at: string): void {
    const since = this.waitingSince.get(taskId);
    if (since) addToTotal(this.human, taskId, measureBetween(since, at));
    this.waitingSince.delete(taskId);
    if (WAITING_FOR_PERSON.has(to)) this.waitingSince.set(taskId, at);
    if (to === TaskState.Done) this.doneAt.set(taskId, at);
    else this.doneAt.delete(taskId);
  }
}

/** Time per task and for the project, from runs and the event log (thesis 3.8). */
export class TaskTimings {
  private readonly runs: readonly Run[];
  private readonly now: string;
  private readonly timeline: EventTimeline;

  constructor(runs: readonly Run[], events: readonly FactoryEvent[], now: string) {
    this.runs = runs;
    this.now = now;
    this.timeline = new EventTimeline(events, now);
  }

  /** The time of every task that has run, by task id. */
  measureTasks(tasks: readonly Task[]): Record<string, TaskTiming> {
    const started = tasks.filter(task => this.findRuns(task).length > 0);
    return Object.fromEntries(started.map(task => [task.id, this.measureTask(task)]));
  }

  /** The project's time: since the factory started, and the sums over its tasks and roles. */
  measureProject(tasks: Readonly<Record<string, TaskTiming>>): ProjectTiming {
    const all = Object.values(tasks);
    const sumOver = (pick: (timing: TaskTiming) => number): number =>
      all.reduce((sum, timing) => sum + pick(timing), 0);
    const { startedAt } = this.timeline;
    return {
      startedAt,
      elapsedMs: startedAt ? measureBetween(startedAt, this.now) : 0,
      workMs: measureWorkTime(this.runs, this.now),
      agentMs: sumOver(timing => timing.agentMs),
      checksMs: sumOver(timing => timing.checksMs),
      humanMs: sumOver(timing => timing.humanMs),
      byRole: this.measureRoles(),
    };
  }

  private measureTask(task: Task): TaskTiming {
    const runs = this.findRuns(task);
    const startedAt = runs
      .map(run => run.startedAt)
      .reduce((first, at) => (at < first ? at : first));
    const doneAt =
      task.state === TaskState.Done ? (this.timeline.doneAt.get(task.id) ?? null) : null;
    return {
      startedAt,
      doneAt,
      elapsedMs: measureBetween(startedAt, doneAt ?? this.now),
      workMs: measureWorkTime(runs, this.now),
      agentMs: runs.reduce((sum, run) => sum + measureRun(run, this.now), 0),
      checksMs: this.timeline.checks.get(task.id) ?? 0,
      humanMs: this.timeline.human.get(task.id) ?? 0,
    };
  }

  private measureRoles(): Partial<Record<AgentRole, number>> {
    const totals = new Map<AgentRole, number>();
    for (const run of this.runs) addToTotal(totals, run.role, measureRun(run, this.now));
    return Object.fromEntries(totals);
  }

  private findRuns(task: Task): Run[] {
    return this.runs.filter(run => run.taskId === task.id);
  }
}

/** What the time of a project is read from. */
export interface TimingSource {
  readonly tasks: readonly Task[];
  readonly runs: readonly Run[];
  readonly events: readonly FactoryEvent[];
}

/** Time per task and for the project, as the snapshot carries it. */
export function buildTimings(
  source: TimingSource,
  now = new Date().toISOString()
): { tasks: Record<string, TaskTiming>; project: ProjectTiming } {
  const timings = new TaskTimings(source.runs, source.events, now);
  const measureTasks = timings.measureTasks(source.tasks);
  return { tasks: measureTasks, project: timings.measureProject(measureTasks) };
}
