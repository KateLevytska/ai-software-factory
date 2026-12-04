// Reasoning effort of a run (run-3, case 3), as a pure function like δ: the same task
// state gives the same effort (reproducibility, thesis 3.8). Priority says how important
// a task is, not how hard: so the base comes from the role, priority shifts it one step,
// and every content rework raises it — effort goes where the model did not manage.
import {
  EFFORT_LEVELS,
  type Effort,
  TaskPriority,
} from '../../../../packages/contracts/src/index.ts';

export interface EffortInput {
  /** The role's own level (agent.md → effort; by default high for opus roles, medium for the others). */
  readonly base: Effort;
  readonly priority?: TaskPriority;
  /** Content reworks the task has spent. */
  readonly reworks?: number;
  /** A level a person fixed for the task: used as it is. */
  readonly override?: Effort;
}

const SHIFT: Readonly<Record<TaskPriority, number>> = {
  [TaskPriority.High]: 1,
  [TaskPriority.Medium]: 0,
  [TaskPriority.Low]: -1,
};

export function computeEffort(input: EffortInput): Effort {
  if (input.override) return input.override;
  const level =
    EFFORT_LEVELS.indexOf(input.base) +
    SHIFT[input.priority ?? TaskPriority.Medium] +
    (input.reworks ?? 0);
  return EFFORT_LEVELS[Math.min(EFFORT_LEVELS.length - 1, Math.max(0, level))]!;
}

export const isEffort = (value: unknown): value is Effort =>
  (EFFORT_LEVELS as readonly unknown[]).includes(value);
