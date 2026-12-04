import { TASK_PRIORITIES, TaskPriority } from '@contracts';
import { Tone } from './tone.enum';

/** How each priority is presented; unset counts as medium (FE-TEXT-01). */
export const TASK_PRIORITY_PRESENTATION: Readonly<
  Record<TaskPriority, { label: string; tone: Tone }>
> = {
  [TaskPriority.High]: { label: 'High', tone: Tone.Error },
  [TaskPriority.Medium]: { label: 'Medium', tone: Tone.Info },
  [TaskPriority.Low]: { label: 'Low', tone: Tone.Neutral },
};

export const TASK_PRIORITY_OPTIONS = TASK_PRIORITIES.map(value => ({
  value,
  label: TASK_PRIORITY_PRESENTATION[value].label,
}));

export const DEFAULT_PRIORITY: TaskPriority = TaskPriority.Medium;

export const PRIORITY_TEXT = {
  label: 'Priority',
  hint: 'Among the ready tasks of one agent the higher priority goes first; dependencies always come first.',
} as const;
