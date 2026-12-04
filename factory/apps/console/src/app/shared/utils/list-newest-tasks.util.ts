import type { Task } from '@contracts';

/** The tasks changed last first: in Done, the ones finished last. */
export const listNewestTasks = (tasks: readonly Task[]): Task[] =>
  [...tasks].sort((one, other) => other.updatedAt.localeCompare(one.updatedAt));
