import type { AgentRole } from '@contracts';

/** An agent a person can give a task to, with the kinds of work it knows. */
export interface NewTaskRoleOption {
  readonly role: AgentRole;
  readonly label: string;
  readonly kinds: readonly string[];
}

/** A task the new one may wait for. */
export interface NewTaskDependencyOption {
  readonly id: string;
  readonly label: string;
}
