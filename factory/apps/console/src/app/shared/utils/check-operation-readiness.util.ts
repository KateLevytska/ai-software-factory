import { TaskState } from '@contracts';
import type { Task } from '@contracts';
import { ApiReadiness } from '@shared/models/api-readiness.enum';
import type { OperationReadiness } from '@shared/models/api-readiness.model';
import { describeState } from '@shared/models/task-state.constants';

/** Readiness of an operation by the state of its task; any other state is work in progress. */
const READINESS_OF_STATE: Partial<Record<TaskState, ApiReadiness>> = {
  [TaskState.Done]: ApiReadiness.Ready,
  [TaskState.Created]: ApiReadiness.Planned,
};
/** From the least to the most finished. */
const ORDER = [ApiReadiness.Planned, ApiReadiness.InProgress, ApiReadiness.Ready];

/**
 * How far each operation (`GET /me/bookings`) is built, from the backend tasks that list it in
 * `operations` (run-3, case 48). An operation two tasks touch is as far as its least finished task.
 */
export function checkOperationReadiness(
  tasks: readonly Task[]
): ReadonlyMap<string, OperationReadiness> {
  const claims = tasks.flatMap(task =>
    (task.operations ?? []).map(operation => ({
      operation,
      readiness: READINESS_OF_STATE[task.state] ?? ApiReadiness.InProgress,
      task: `${task.id} · ${describeState(task.state)}`,
    }))
  );
  const out = new Map<string, OperationReadiness>();
  for (const { operation, readiness, task } of claims) {
    const known = out.get(operation);
    if (!known || ORDER.indexOf(readiness) < ORDER.indexOf(known.readiness))
      out.set(operation, { readiness, task });
  }
  return out;
}
