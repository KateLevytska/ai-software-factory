// When tasks start (thesis 2.4.1): tasks open when their dependencies are done, start by
// priority within the concurrency of the Factory and of each role, and runs a previous process
// left unfinished are closed and retried. The scheduler also says when the Factory is idle.
import {
  EventType,
  RunStatus,
  TaskPriority,
  TaskState,
  type Task,
} from '../../../../packages/contracts/src/index.ts';
import { isReady } from '../domain/state-machine.ts';
import {
  ALL_EVENTS,
  PRIORITY_RANK,
  QUEUED_STATES,
  REASON_LENGTH,
  RUNNING_STATES,
} from './orchestrator.constants.ts';
import { OrchestratorPart } from './orchestrator-part.ts';
import { waitsForBrand } from './brand-dependants.ts';
import { TransitionType } from '../domain/transition-input.ts';
import { statfsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { findLimitReset } from './provider-limit.ts';

const BYTES_PER_GIB = 1_073_741_824;

/** How much of a provider's refusal the pause event keeps. */
const LIMIT_REASON_LENGTH = 300;
const AGENT_FAILED = 'agent failed';

/** Ready tasks in the order they start: higher priority first, then the backlog order. */
function sortByPriority(tasks: readonly Task[]): Task[] {
  const rank = (task: Task): number => PRIORITY_RANK[task.priority ?? TaskPriority.Medium];
  return tasks
    .map((task, index) => ({ task, index }))
    .sort((left, right) => rank(left.task) - rank(right.task) || left.index - right.index)
    .map(entry => entry.task);
}

export class Scheduler extends OrchestratorPart {
  private running = false;
  private idleAnnounced = false;
  private settled: Promise<void> = Promise.resolve();
  private resolveSettled: (() => void) | null = null;

  get isRunning(): boolean {
    return this.running;
  }

  /** Resolves when no run is active and nothing more can be scheduled (tests, demos). */
  waitUntilIdle(): Promise<void> {
    return this.settled;
  }

  /** Starts scheduling; returns false when the Factory was running already. */
  start(): boolean {
    if (this.running) return false;
    this.running = true;
    this.idleAnnounced = false;
    this.kernel.wakeStartWaiters();
    return true;
  }

  /** Stops scheduling new runs; runs in progress finish normally. */
  pause(): void {
    this.running = false;
  }

  /**
   * A provider limit stops every agent alike: the run does not count as an attempt (δ: interrupted),
   * the Factory pauses and says until when, and a person (or the next start) resumes it.
   */
  pauseForProviderLimit(task: Task, reason: string): void {
    this.kernel.apply(task, { type: TransitionType.Interrupted }, 'environment: provider limit');
    this.pauseOnProviderLimit(reason);
  }

  /** Pause dispatch without changing a task already stopped at review or QA; resume at the reset. */
  pauseOnProviderLimit(reason: string): void {
    if (!this.running) return;
    this.pause();
    const why = reason.slice(0, LIMIT_REASON_LENGTH);
    const reset = findLimitReset(reason, new Date());
    this.kernel.publish(EventType.FactoryPaused, null, {
      reason: reset
        ? `the agent provider refused the run (limit); the Factory starts again at ${reset.toLocaleTimeString()}: ${why}`
        : `the agent provider refused the run (limit); press Start after it resets: ${why}`,
    });
    if (reset) this.resumeAt(reset);
  }

  /** Starts again at a moment unless a person started (or the process stopped) before. */
  private resumeAt(moment: Date): void {
    const timer = setTimeout(
      () => {
        if (this.start()) this.scheduleTasks();
      },
      Math.max(0, moment.getTime() - Date.now())
    );
    timer.unref();
  }

  /** Free bytes on the disk of the temporary folder; null when the platform cannot say. */
  private readFreeBytes(): number | null {
    try {
      const stats = statfsSync(tmpdir());
      return stats.bavail * stats.bsize;
    } catch {
      return null;
    }
  }

  /**
   * A disk too full for a run pauses the Factory with the reason before a run fails on it (run-11:
   * ENOSPC at 17:56 stopped QA and two tasks went BLOCKED). Checked where the policy asks for it.
   */
  private pauseWhenDiskIsFull(): boolean {
    const needed = this.deps.policy.minFreeDiskBytes;
    if (needed === undefined) return false;
    const free = this.readFreeBytes();
    if (free === null || free >= needed) return false;
    this.pause();
    this.kernel.publish(EventType.FactoryPaused, null, {
      reason: `the disk is almost full (${(free / BYTES_PER_GIB).toFixed(1)} GB free, a run needs ${(needed / BYTES_PER_GIB).toFixed(0)} GB): free some space, then press Start`,
    });
    return true;
  }

  /** A run started: the Factory is busy again. */
  noteRunStarted(): void {
    this.idleAnnounced = false;
    this.trackIdle();
  }

  /** Opens tasks whose dependencies are done and starts what can run. */
  scheduleTasks(): void {
    this.openReadyTasks();
    if (this.running) this.startQueuedTasks();
    this.trackIdle();
  }

  private openReadyTasks(): void {
    const tasks = this.store.listTasks(this.deps.projectId);
    const readState = (id: string): TaskState | undefined =>
      tasks.find(task => task.id === id)?.state;
    const ready = tasks.filter(
      task => task.state === TaskState.Created && isReady(task, readState)
    );
    for (const task of ready)
      this.kernel.apply(task, { type: TransitionType.DepsSatisfied }, 'dependencies done');
  }

  private startQueuedTasks(): void {
    if (this.pauseWhenDiskIsFull()) return;
    const queued = sortByPriority(this.store.listTasks(this.deps.projectId)).filter(task =>
      this.isStartable(task)
    );
    for (const task of queued) {
      if (this.kernel.countBusyTasks() >= this.deps.policy.concurrency) return;
      if (!this.isRoleBusy(task)) void this.pipeline.executeTask(task);
    }
  }

  private isStartable(task: Task): boolean {
    return (
      QUEUED_STATES.has(task.state) &&
      !this.kernel.active.has(task.id) &&
      Boolean(this.deps.quality[task.role]) &&
      !waitsForBrand(task, this.store.listTasks(this.deps.projectId))
    );
  }

  /**
   * One agent per role at a time: tasks of a busy role wait in the queue. Agents working now count,
   * and so do runs already waiting for the slot (a merge of approved work), which go first (run-12);
   * a task of the role in review or QA leaves the slot free (run-3, case 63).
   */
  private isRoleBusy(task: Task): boolean {
    const taken = this.kernel.countRoleAgents(task.role) + this.kernel.countRoleWaiters(task.role);
    return taken >= this.kernel.limitOf(task.role);
  }

  /** Holds a task's next agent run while the Factory is paused (see TaskKernel.waitForStart). */
  waitForStart(taskId: string, signal: AbortSignal): Promise<void> {
    return this.kernel.waitForStart(
      taskId,
      { isRunning: () => this.running, onWaiting: () => this.trackIdle() },
      signal
    );
  }

  private trackIdle(): void {
    if (this.kernel.countUnheldTasks() > 0) {
      this.settled = this.resolveSettled
        ? this.settled
        : new Promise(resolve => (this.resolveSettled = resolve));
      return;
    }
    if (this.running && this.hasQueuedWork()) return;
    if (this.running && !this.idleAnnounced) this.announceIdle();
    this.resolveSettled?.();
    this.resolveSettled = null;
  }

  /** Queued tasks that may start; one waiting for the brand's approval waits for a person. */
  private hasQueuedWork(): boolean {
    const tasks = this.store.listTasks(this.deps.projectId);
    return tasks.some(
      task =>
        QUEUED_STATES.has(task.state) && this.deps.quality[task.role] && !waitsForBrand(task, tasks)
    );
  }

  private announceIdle(): void {
    this.idleAnnounced = true;
    const tasks = this.store.listTasks(this.deps.projectId);
    const isInState = (state: TaskState): string[] =>
      tasks.filter(task => task.state === state).map(task => task.id);
    this.kernel.publish(EventType.FactoryIdle, null, {
      done: isInState(TaskState.Done).length,
      waiting: isInState(TaskState.Waiting),
      blocked: isInState(TaskState.Blocked),
    });
  }

  /**
   * Work a previous process left unfinished (thesis 3.5.1): its runs are closed
   * as interrupted and the tasks are retried from their last persisted state.
   * A technical retry is not a quality failure and is not counted as one.
   */
  recoverInterrupted(): void {
    this.explainAgentFailures();
    const orphaned = this.store
      .listTasks(this.deps.projectId)
      .filter(task => RUNNING_STATES.has(task.state) && !this.kernel.active.has(task.id));
    for (const task of orphaned) {
      // Work that waits for its review keeps it: only the review runs again, not the executor (run-6).
      const result = task.state === TaskState.Review ? this.store.findLatestResult(task.id) : null;
      if (result) {
        this.closeRunningRuns(task);
        void this.pipeline.continueReview(task, result);
      } else this.interrupt(task);
    }
  }

  /** Tasks blocked before the reason carried the agent's own words take them from its last run. */
  private explainAgentFailures(): void {
    const failed = this.store
      .listTasks(this.deps.projectId)
      .filter(task => task.state === TaskState.Blocked && task.blockedReason === AGENT_FAILED);
    for (const task of failed) this.explainAgentFailure(task);
  }

  private explainAgentFailure(task: Task): void {
    const finished = this.store
      .listEventsAfter(0, ALL_EVENTS)
      .filter(event => event.type === EventType.RunFinished && event.taskId === task.id)
      .at(-1);
    const summary = String(finished?.data['summary'] ?? '').trim();
    if (!summary) return;
    const reason = `the agent stopped: ${summary}`.slice(0, REASON_LENGTH);
    this.store.saveTask({ ...task, blockedReason: reason, lastReason: reason });
  }

  /** Runs a stopped orchestrator left `running` end as failed: interrupted by the restart. */
  private closeRunningRuns(task: Task): void {
    const runs = this.store
      .listRuns()
      .filter(run => run.taskId === task.id && run.status === RunStatus.Running);
    for (const run of runs) {
      this.store.saveRun({ ...run, status: RunStatus.Failed, endedAt: new Date().toISOString() });
      this.kernel.publishEvent({
        type: EventType.RunFinished,
        taskId: task.id,
        runId: run.id,
        data: {
          status: RunStatus.Failed,
          summary: 'interrupted by a restart',
          usage: run.usage,
          costUsd: run.costUsd,
          turns: run.turns,
          handback: null,
        },
      });
    }
  }

  private interrupt(task: Task): void {
    this.closeRunningRuns(task);
    this.kernel.apply(
      task,
      { type: TransitionType.Interrupted },
      'recovery: interrupted by a restart'
    );
  }
}
