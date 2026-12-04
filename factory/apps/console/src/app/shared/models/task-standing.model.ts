import type { AgentRole } from '@contracts';

/** Why nobody works on a task right now, as a badge and its explanation. */
export interface TaskHold {
  readonly label: string;
  readonly detail: string;
}

/** The run that works on a task now: whose it is and what it does. */
export interface ActiveRun {
  readonly runId: string;
  readonly role: AgentRole;
  /** working, reviewing or testing. */
  readonly label: string;
  readonly since: string;
}

/** Where a task stands: who works on it, or why nobody does, and how many attempts it has left. */
export interface TaskStanding {
  readonly hold: TaskHold | null;
  readonly active: ActiveRun | null;
  /** Runs of the task itself (reviews and QA verifications not counted). */
  readonly runs: number;
  readonly reworksLeft: number;
  /** "run 3 · 1 auto-rework(s) left · 2 handback(s)". */
  readonly counters: string;
}
