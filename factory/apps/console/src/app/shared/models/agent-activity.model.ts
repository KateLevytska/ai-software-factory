import type { AgentRole, FactoryEvent } from '@contracts';

/** What one agent role is doing now and has done so far. */
export interface AgentActivityViewModel {
  readonly role: AgentRole;
  /** Tasks the role is running right now (a role may run several in parallel). */
  readonly working: readonly string[];
  /** Its latest visible action in the event log. */
  readonly lastEvent: FactoryEvent | null;
  readonly runs: number;
  /** Tasks the role owns that are not DONE yet, and those that are. */
  readonly openTasks: number;
  readonly doneTasks: number;
  readonly costUsd: number;
}
