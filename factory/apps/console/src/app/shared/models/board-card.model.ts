import { HumanDecisionKind } from '@contracts';
import type { AgentRole, TaskPriority, TaskState } from '@contracts';
import type { ActiveRun, TaskHold } from './task-standing.model';

/** A decision a person can take from a card without opening the task. */
export type CardDecisionKind =
  | HumanDecisionKind.Comment
  | HumanDecisionKind.Correct
  | HumanDecisionKind.Resume
  | HumanDecisionKind.Reopen;

export interface CardAction {
  readonly kind: CardDecisionKind;
  readonly label: string;
  /** A note that changes no state is the quieter button. */
  readonly secondary: boolean;
}

/** A new priority chosen on a card. */
export interface CardPriority {
  readonly taskId: string;
  readonly priority: TaskPriority;
}

/** A decision taken on a card, as the board reports it to the page. */
export interface CardDecision {
  readonly taskId: string;
  readonly kind: CardDecisionKind;
  readonly comment: string;
}

/** Tests a QA agent of the task runs now, and who runs them. */
export interface RunningTests {
  readonly role: AgentRole;
  /** The role as the console names it: "QA Agent". */
  readonly by: string;
}

/** One task card: while a run is active, the agent working on it (its icon is the only one). */
export interface BoardCardViewModel {
  readonly id: string;
  readonly title: string;
  /** First lines of what the task delivers; null for a task without a description. */
  readonly description: string | null;
  readonly state: TaskState;
  readonly url: string;
  /** Runs, automatic reworks left, handbacks. */
  readonly counters: string;
  readonly active: (ActiveRun & { readonly elapsed: string }) | null;
  /** Tests a QA agent runs now; null while none run. */
  readonly tests: RunningTests | null;
  /** Why nobody works on it now: blocked by another task, queued, the factory paused. */
  readonly hold: TaskHold | null;
  /** Why the last attempt went back, for a task that is being reworked. */
  readonly lastReason: string | null;
  /** Time from the first run to DONE (or until now). */
  readonly elapsed: string | null;
  readonly pullRequest: { readonly label: string; readonly url: string | null } | null;
  readonly actions: readonly CardAction[];
  /** Order in its agent's queue; shown and changeable while the task is not finished. */
  readonly priority: TaskPriority | undefined;
  /** Not finished yet: its priority can still change the queue. */
  readonly prioritizable: boolean;
  /** Created by a person in the console. */
  readonly manual: boolean;
  /** A finished task: the tasks that already build on it (shown before reopening); empty otherwise. */
  readonly dependants: string;
}
