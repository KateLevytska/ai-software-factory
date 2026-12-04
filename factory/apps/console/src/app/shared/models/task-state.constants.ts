import { TASK_STATES, currentState, TaskState } from '@contracts';
import { Tone } from './tone.enum';

/** Task states by name, for comparisons without string literals (FE-AUTH-01). */
/** How each task state is presented; the label is always shown (FE-TEXT-02). */
export const TASK_STATE_PRESENTATION: Readonly<Record<TaskState, { label: string; tone: Tone }>> = {
  [TaskState.Created]: { label: 'Backlog', tone: Tone.Neutral },
  [TaskState.Open]: { label: 'Open', tone: Tone.Neutral },
  [TaskState.InProgress]: { label: 'In progress', tone: Tone.Info },
  [TaskState.Validating]: { label: 'Validating', tone: Tone.Info },
  [TaskState.Review]: { label: 'Review', tone: Tone.Info },
  [TaskState.ReadyToTest]: { label: 'Ready to test', tone: Tone.Info },
  [TaskState.InTest]: { label: 'In test', tone: Tone.Info },
  [TaskState.Waiting]: { label: 'Waiting for you', tone: Tone.Warning },
  [TaskState.Rework]: { label: 'Rework', tone: Tone.Warning },
  [TaskState.Blocked]: { label: 'Blocked', tone: Tone.Error },
  [TaskState.Failed]: { label: 'Failed', tone: Tone.Error },
  [TaskState.Done]: { label: 'Done', tone: Tone.Success },
};

/** States on the board: CREATED waits in the backlog (run-3, case 20). */
export const BOARD_STATES: readonly TaskState[] = TASK_STATES.filter(
  state => state !== TaskState.Created
);

/** Label of a state as an event reports it; events of older runs use READY and TESTING. */
export function describeState(state: string): string {
  return TASK_STATE_PRESENTATION[currentState(state)]?.label ?? state;
}

/**
 * States in which a task's work is merged into main: a dependent task may start (the orchestrator's
 * Ready rule, run-4 case 30).
 */
export const MERGED_STATES: ReadonlySet<TaskState> = new Set([
  TaskState.ReadyToTest,
  TaskState.InTest,
  TaskState.Done,
]);
