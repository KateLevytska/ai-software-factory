import { TASK_PRIORITIES, type Task, TaskState } from '@contracts';
import { buildTaskDetailsUrl } from '@core/routing/app-routes.constants';
import type {
  BacklogDependencyViewModel,
  BacklogItemViewModel,
} from '@shared/models/backlog.model';
import { DEFAULT_PRIORITY } from '@shared/models/task-priority.constants';
import { describeState, MERGED_STATES } from '@shared/models/task-state.constants';
import { buildBoardCard, type BoardCardContext } from './build-board-card.util';

/**
 * The backlog (run-3, cases 20 and 39): tasks in CREATED in the order the Factory takes them —
 * priority, then id — each as its board card with the tasks it still waits for.
 */
export function buildBacklogItems(context: BoardCardContext): BacklogItemViewModel[] {
  const byId = new Map(context.tasks.map(task => [task.id, task]));
  return context.tasks
    .filter(task => task.state === TaskState.Created)
    .sort(compareByPriorityThenId)
    .map(task => ({ card: buildBoardCard(task, context), waitsFor: listWaitsFor(task, byId) }));
}

const rank = (task: Task): number => TASK_PRIORITIES.indexOf(task.priority ?? DEFAULT_PRIORITY);

function compareByPriorityThenId(left: Task, right: Task): number {
  return rank(left) - rank(right) || left.id.localeCompare(right.id, 'en', { numeric: true });
}

/** Dependencies of a task that are not merged yet. */
function listWaitsFor(task: Task, byId: ReadonlyMap<string, Task>): BacklogDependencyViewModel[] {
  return task.dependsOn
    .map(id => byId.get(id))
    .filter((dependency): dependency is Task => dependency !== undefined)
    .filter(dependency => !MERGED_STATES.has(dependency.state))
    .map(dependency => ({
      id: dependency.id,
      url: buildTaskDetailsUrl(dependency.id),
      state: describeState(dependency.state),
    }));
}
