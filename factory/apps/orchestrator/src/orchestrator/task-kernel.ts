// What every part of the orchestrator shares: the dependencies, the runs going on, and the one
// way a task changes state (δ, thesis 2.4.3) and an event is published (thesis 2.6.1).
import {
  AgentRole,
  EventType,
  TaskState,
  WaitingReason,
  type Task,
} from '../../../../packages/contracts/src/index.ts';
import {
  applyTransition,
  type TransitionInput,
  type TransitionPolicy,
} from '../domain/state-machine.ts';
import {
  DEFAULT_MAX_AUTO_REWORK,
  EVENT_STATUS,
  REASON_LENGTH,
  REVIEWER_OF,
  RUN_ID,
} from './orchestrator.constants.ts';
import type { OrchestratorDeps } from './orchestrator.types.ts';
import { describeReturn } from '../domain/return-cause.ts';

/** A run going on, by task id: what a person's stop or correction cancels. */
export interface ActiveRun {
  readonly runId: string;
  readonly controller: AbortController;
  /**
   * The role whose agent works on the task now; null while only the Factory does (gates, merge,
   * waiting for a reviewer or QA). A role's slot is taken by its agents only (run-3, case 63).
   */
  readonly role: AgentRole | null;
  /**
   * The lane of the role's slot: QA verifies frontend and backend tasks in lanes of their own, so
   * two QA agents work at once, one per layer (run-4, case 31; decision of 15:11). Null: the role's only lane.
   */
  readonly lane?: string | null;
}

/** States after which the reason of the change is kept on the task. */
const KEEPS_REASON: ReadonlySet<TaskState> = new Set([TaskState.Rework, TaskState.Blocked]);
/** States after which the feedback of δ is kept for the next attempt. */
const KEEPS_FEEDBACK: ReadonlySet<TaskState> = new Set([TaskState.Rework, TaskState.Created]);
/** Width of the number in a task id: F-01. */
const ID_DIGITS = 2;

/** A slot of a role: one lane of its agents. */
interface RoleSlot {
  readonly role: AgentRole;
  readonly lane: string | null;
  /**
   * Finishing work goes before new work: QA's gates of a run that is done wait ahead of the next
   * QA agent (run-12, 19:51: a restart queued every task's QA at once, and the gates of B-17, B-18,
   * F-09 waited 25+ min behind them, though they take 15 s).
   */
  readonly priority?: boolean;
}

export class TaskKernel {
  readonly deps: OrchestratorDeps;
  /** Runs going on, by task id. */
  readonly active = new Map<string, ActiveRun>();
  /** Role of every run this process started (event attribution). */
  private readonly runRoles = new Map<string, AgentRole>();
  /** Agent runs waiting for a free slot of their role. */
  private roleWaiters: (() => void)[] = [];
  /** Tasks whose agent waits for a slot of its role, with that slot (they do not count against the concurrency). */
  private readonly waitingForRole = new Map<string, RoleSlot>();
  /** Tasks whose next agent run waits for Start: a paused Factory starts nothing (run-6). */
  private readonly waitingForStart = new Set<string>();
  private startWaiters: Array<() => void> = [];
  /** Called when a task becomes DONE (its dependants open, its backlog is created). */
  private onDone: (task: Task) => void = () => undefined;

  constructor(deps: OrchestratorDeps) {
    this.deps = deps;
  }

  onTaskDone(listener: (task: Task) => void): void {
    this.onDone = listener;
  }

  registerRun(runId: string, role: AgentRole): void {
    this.runRoles.set(runId, role);
  }

  /** How many agents of the role may work at once: its own limit, else perRole (default 1). */
  limitOf(role: AgentRole): number {
    return this.deps.policy.perRoleLimits?.[role] ?? this.deps.policy.perRole ?? 1;
  }

  /** Agents of a role working now in one lane, on any task but `exceptTaskId`. */
  countRoleAgents(
    role: AgentRole,
    exceptTaskId: string | null = null,
    lane: string | null = null
  ): number {
    return [...this.active].filter(
      ([taskId, run]) => run.role === role && (run.lane ?? null) === lane && taskId !== exceptTaskId
    ).length;
  }

  /**
   * Agent runs of a role waiting in one lane for its slot: a merge or a follow-up of work already
   * done. The scheduler leaves them the slot before it starts new work (run-12: merges of approved
   * B-08 and B-03 waited 44 minutes while every free backend slot went to the next task).
   */
  countRoleWaiters(role: AgentRole, lane: string | null = null): number {
    return [...this.waitingForRole.values()].filter(
      slot => slot.role === role && (slot.lane ?? null) === lane
    ).length;
  }

  /**
   * Takes a slot of the role for the task's agent run, waiting while the role's slots are taken
   * (one agent per role: perRole). Waiters take a freed slot in the order they came: first come,
   * first served (run-12: the QA gates of B-10 waited 19 minutes while QA runs of B-25 and B-11 that
   * came later took the slot first). A stop of the run ends the wait.
   */
  async claimRole(taskId: string, slot: RoleSlot, signal: AbortSignal): Promise<void> {
    const { role, lane } = slot;
    this.waitingForRole.delete(taskId);
    this.waitingForRole.set(taskId, slot);
    try {
      while (this.mustWait(taskId, slot) && !signal.aborted)
        await new Promise<void>(resolve => {
          this.roleWaiters.push(resolve);
          signal.addEventListener('abort', () => resolve(), { once: true });
        });
    } finally {
      this.waitingForRole.delete(taskId);
    }
    this.setActiveRole(taskId, role, lane);
  }

  /** The slot is taken, or a run that came earlier waits for the same one. */
  private mustWait(taskId: string, slot: RoleSlot): boolean {
    const { role, lane } = slot;
    if (this.countRoleAgents(role, taskId, lane) >= this.limitOf(role)) return true;
    return this.isBehindAnotherWaiter(taskId, slot);
  }

  /**
   * Whether another run waits for the same slot ahead of the task's: a priority waiter before the
   * others, and among equals the one that came first (the map keeps arrival order).
   */
  private isBehindAnotherWaiter(taskId: string, slot: RoleSlot): boolean {
    let cameFirst = true;
    for (const [waitingTaskId, waiting] of this.waitingForRole) {
      if (waitingTaskId === taskId) {
        cameFirst = false;
        continue;
      }
      if (waiting.role !== slot.role || (waiting.lane ?? null) !== (slot.lane ?? null)) continue;
      const theirs = Boolean(waiting.priority);
      if (theirs !== Boolean(slot.priority) ? theirs : cameFirst) return true;
    }
    return false;
  }

  /**
   * Tasks the Factory works on now: an agent or the Factory's own steps (gates, merge). A task that
   * only waits for its role's slot (four tasks queued for one QA) takes none of the Factory's
   * concurrency, so executors keep working meanwhile (run-4, case 35).
   */
  countBusyTasks(): number {
    return [...this.active.keys()].filter(taskId => !this.isWaiting(taskId)).length;
  }

  /** Tasks the Factory still works on or will without a person: all but those waiting for Start. */
  countUnheldTasks(): number {
    return [...this.active.keys()].filter(taskId => !this.waitingForStart.has(taskId)).length;
  }

  private isWaiting(taskId: string): boolean {
    return this.waitingForRole.has(taskId) || this.waitingForStart.has(taskId);
  }

  /**
   * Holds the task's next agent run while the Factory is paused, until Start or until the run is
   * stopped. A paused Factory starts nothing, also not the next step of a review or a QA chain, so a
   * restart never waits for chains that keep starting runs (run-6: two restarts timed out).
   */
  async waitForStart(
    taskId: string,
    hold: { readonly isRunning: () => boolean; readonly onWaiting: () => void },
    signal: AbortSignal
  ): Promise<void> {
    const { isRunning, onWaiting } = hold;
    if (isRunning() || signal.aborted) return;
    this.waitingForStart.add(taskId);
    onWaiting();
    try {
      while (!isRunning() && !signal.aborted)
        await new Promise<void>(resolve => {
          this.startWaiters.push(resolve);
          signal.addEventListener('abort', () => resolve(), { once: true });
        });
    } finally {
      this.waitingForStart.delete(taskId);
    }
  }

  /** The Factory started: every held run checks again whether it may go. */
  wakeStartWaiters(): void {
    // They count as working again at once, before they resume: Start must not look idle.
    this.waitingForStart.clear();
    const waiters = this.startWaiters;
    this.startWaiters = [];
    for (const wake of waiters) wake();
  }

  /** The task's agent finished: its role's slot is free for the next agent. */
  releaseRole(taskId: string): void {
    this.setActiveRole(taskId, null);
  }

  /** Wakes every waiting agent run; each checks again whether its role is free. */
  wakeRoleWaiters(): void {
    const waiters = this.roleWaiters;
    this.roleWaiters = [];
    for (const wake of waiters) wake();
  }

  private setActiveRole(taskId: string, role: AgentRole | null, lane: string | null = null): void {
    const active = this.active.get(taskId);
    if (active) this.active.set(taskId, { ...active, role, lane });
    this.wakeRoleWaiters();
  }

  /** Applies δ to a task, keeps the result and publishes the change. */
  apply(task: Task, input: TransitionInput, cause: string): Task {
    const result = applyTransition(task, input, this.getTransitionPolicy(task.role));
    const updated = this.buildUpdatedTask(task, result, cause);
    if (result.feedback !== null && KEEPS_FEEDBACK.has(result.state))
      this.deps.store.saveFeedback(task.id, result.feedback);
    this.deps.store.saveTask(updated);
    const reason = updated.blockedReason ?? result.feedback ?? cause;
    this.publish(EventType.TaskStateChanged, task, {
      from: task.state,
      to: updated.state,
      attempt: updated.attempt,
      cause: cause.split(':')[0],
      reason,
      // A return carries whose problem it is, for the metrics (case 47).
      ...(KEEPS_REASON.has(updated.state) ? describeReturn(cause, reason) : {}),
      ...(updated.waitingFor ? { waitingFor: updated.waitingFor } : {}),
    });
    if (updated.state === TaskState.Done && task.state !== TaskState.Done) this.onDone(updated);
    return updated;
  }

  /** The task after δ: state and counters, the newest pull request, questions only while it waits. */
  private buildUpdatedTask(
    task: Task,
    result: ReturnType<typeof applyTransition>,
    cause: string
  ): Task {
    // The pull request is updated by repository steps while a run goes on: keep the newest.
    const pr = this.deps.store.findTask(task.id)?.pr ?? task.pr;
    const { questions, ...rest } = task;
    const waiting = result.state === TaskState.Waiting;
    const keptQuestions = waiting && questions?.length ? { questions } : {};
    return {
      ...rest,
      ...(pr ? { pr } : {}),
      ...keptQuestions,
      state: result.state,
      attempt: result.attempt,
      reworks: result.reworks,
      reworksBy: result.reworksBy,
      followUpsBy: result.followUpsBy,
      designFixes: result.designFixes,
      blockedReason: result.blockedReason,
      updatedAt: new Date().toISOString(),
      waitingFor: waiting ? this.resolveWaitingReason(task) : null,
      ...this.describeLastReason(result, cause),
    };
  }

  /** Why the task last went back or stopped; DONE clears it. */
  private describeLastReason(
    result: ReturnType<typeof applyTransition>,
    cause: string
  ): Pick<Task, 'lastReason'> {
    if (result.state === TaskState.Done) return { lastReason: null };
    if (!KEEPS_REASON.has(result.state)) return {};
    return {
      lastReason: (result.blockedReason ?? result.feedback ?? cause).slice(0, REASON_LENGTH),
    };
  }

  private resolveWaitingReason(task: Task): WaitingReason | null {
    return task.waitingFor ?? (task.gate ? WaitingReason.Approval : null);
  }

  /** δ uses the rework limit of the task's role (its validation.yaml) unless the policy overrides it. */
  getTransitionPolicy(role: AgentRole): TransitionPolicy {
    const { policy, quality } = this.deps;
    return {
      maxAutoRework:
        policy.maxAutoRework ?? quality[role]?.maxAutoRework ?? DEFAULT_MAX_AUTO_REWORK,
    };
  }

  requireTask(id: string): Task {
    const task = this.deps.store.findTask(id);
    if (!task) throw new Error(`unknown task ${id}`);
    return task;
  }

  /** QA: the tasks a task verifies, as they are now. */
  findRelatedTasks(task: Task): Task[] {
    // The designer reads the UI brief of the screens it designs: the screen tasks waiting for it (run-8).
    if (task.role === AgentRole.Designer)
      return this.deps.store
        .listTasks(this.deps.projectId)
        .filter(screen => screen.ui && screen.dependsOn.includes(task.id));
    return (task.verifies ?? [])
      .map(id => this.deps.store.findTask(id))
      .filter((related): related is Task => related !== undefined);
  }

  /** The stack's own reviewer, or the generic review agent when only that one is enabled. */
  findReviewer(role: AgentRole): AgentRole | null {
    const specific = REVIEWER_OF[role];
    if (specific && this.deps.quality[specific]) return specific;
    return this.deps.quality[AgentRole.ReviewAgent] ? AgentRole.ReviewAgent : null;
  }

  /** The next free id with a prefix: F-03 after F-01 and F-02. */
  allocateTaskId(prefix: string): string {
    const pattern = new RegExp(`^${prefix}-(\\d+)$`);
    const numbers = this.deps.store
      .listTasks(this.deps.projectId)
      .map(task => Number(pattern.exec(task.id)?.[1] ?? 0));
    return `${prefix}-${String(Math.max(0, ...numbers) + 1).padStart(ID_DIGITS, '0')}`;
  }

  /** A run id that was never used: a review or QA run repeated on the same work gets -2, -3… (thesis 3.4). */
  allocateRunId(base: string): string {
    let id = base;
    for (let attempt = 2; this.deps.store.run(id); attempt++) id = `${base}-${attempt}`;
    return id;
  }

  /** Publishes an event of a task (with the run going on for it) or of the Factory (null). */
  publish(type: EventType, task: Task | null, data: Record<string, unknown>): void {
    const taskId = task?.id ?? null;
    const runId = taskId ? (this.active.get(taskId)?.runId ?? null) : null;
    this.publishEvent({ type, taskId, runId, data });
  }

  /** e = ⟨id, timestamp, project, task, agent, type, status, metadata⟩ (thesis 2.6.1). */
  publishEvent(event: {
    readonly type: EventType;
    readonly taskId: string | null;
    readonly runId: string | null;
    readonly data: Record<string, unknown>;
  }): void {
    this.deps.bus.publish({
      ...event,
      projectId: this.deps.projectId,
      agent: this.resolveRunRole(event.runId, event.taskId),
      status: EVENT_STATUS[event.type]?.(event.data) ?? null,
    });
  }

  /** Role of the agent of a run: the reviewer or QA agent for sub-runs, the task's role otherwise. */
  private resolveRunRole(runId: string | null, taskId: string | null): AgentRole | null {
    const taskRole = taskId ? (this.deps.store.findTask(taskId)?.role ?? null) : null;
    if (!runId) return taskRole;
    return this.runRoles.get(runId) ?? this.resolveSubRunRole(runId, taskRole);
  }

  /** A run this process did not start: its id says whether it was a review or a QA run. */
  private resolveSubRunRole(runId: string, taskRole: AgentRole | null): AgentRole | null {
    if (RUN_ID.qaReview.test(runId)) return AgentRole.QaReviewer;
    if (RUN_ID.qa.test(runId)) return AgentRole.QaAgent;
    if (!RUN_ID.review.test(runId)) return taskRole;
    return (taskRole && this.findReviewer(taskRole)) ?? AgentRole.ReviewAgent;
  }
}
