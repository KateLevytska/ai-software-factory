import { TaskState } from '@contracts';

/** Human actions the console offers for a task; mirrors the allowed edges of δ in the orchestrator. */
export interface TaskActions {
  readonly approve: boolean;
  readonly resume: boolean;
  /** Send back with a comment: stops the work in progress and reworks it. */
  readonly correct: boolean;
  /** A note for the next attempt, no state change. */
  readonly comment: boolean;
  /** Reopen finished work with a comment. */
  readonly reopen: boolean;
  /** Accept merged work as it is, DONE without another QA or design review (25.11). */
  readonly accept: boolean;
  readonly needsHuman: boolean;
}

const APPROVABLE: ReadonlySet<TaskState> = new Set<TaskState>([TaskState.Waiting]);
const RESUMABLE: ReadonlySet<TaskState> = new Set<TaskState>([TaskState.Blocked]);
const CORRECTABLE: ReadonlySet<TaskState> = new Set<TaskState>([
  TaskState.InProgress,
  TaskState.Validating,
  TaskState.Review,
  TaskState.ReadyToTest,
  TaskState.InTest,
  TaskState.Waiting,
]);
const COMMENTABLE: ReadonlySet<TaskState> = new Set<TaskState>([
  TaskState.Created,
  TaskState.Open,
  TaskState.Rework,
  TaskState.InProgress,
]);

/** Merged work only QA or the design review is left for: a person may accept it as it is. */
const ACCEPTABLE: ReadonlySet<TaskState> = new Set<TaskState>([
  TaskState.ReadyToTest,
  TaskState.InTest,
]);
/** Merged work a design review or QA sent back or stopped: acceptable too, as the orchestrator allows. */
const ACCEPTABLE_WHEN_MERGED: ReadonlySet<TaskState> = new Set<TaskState>([
  TaskState.Blocked,
  TaskState.Rework,
]);

/** Which decisions a human may take for a task in `state`; `merged`: its work is on main. */
export function listTaskActions(state: TaskState, merged = false): TaskActions {
  return {
    accept: ACCEPTABLE.has(state) || (merged && ACCEPTABLE_WHEN_MERGED.has(state)),
    approve: APPROVABLE.has(state),
    resume: RESUMABLE.has(state),
    correct: CORRECTABLE.has(state),
    comment: COMMENTABLE.has(state),
    reopen: state === TaskState.Done,
    needsHuman: APPROVABLE.has(state) || RESUMABLE.has(state),
  };
}
