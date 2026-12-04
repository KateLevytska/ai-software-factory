import type { FactoryEvent, ProjectSummary, Run, Task } from '@contracts';
import { buildTaskDetailsUrl } from '@core/routing/app-routes.constants';
import { BOARD_CARD_TEXT } from '@shared/models/board-card.constants';
import type {
  BoardCardViewModel,
  CardAction,
  CardDecisionKind,
} from '@shared/models/board-card.model';
import { formatDuration } from './format-duration.util';
import { formatRepoPaths } from './format-repo-paths.util';
import { listTaskActions } from './list-task-actions.util';
import { describeTaskStanding } from './describe-task-standing.util';
import { findRunningTests } from './find-running-tests.util';
import { HumanDecisionKind, TaskState, measureWorkTime } from '@contracts';

const CARD_ACTIONS: readonly CardDecisionKind[] = [
  HumanDecisionKind.Comment,
  HumanDecisionKind.Correct,
  HumanDecisionKind.Resume,
  HumanDecisionKind.Reopen,
];

/** What a card is built from besides its task: the board and the backlog pass the same. */
export interface BoardCardContext {
  readonly tasks: readonly Task[];
  readonly runs: readonly Run[];
  readonly project: Pick<ProjectSummary, 'running' | 'limits' | 'concurrency'>;
  /** The current time, for the timers of running work. */
  readonly now: number;
  /** Live events, for the tests a QA agent runs now; none: no card shows running tests. */
  readonly events?: readonly FactoryEvent[];
}

/** The card of a task on the board and in the backlog (run-3, case 39). */
export function buildBoardCard(task: Task, context: BoardCardContext): BoardCardViewModel {
  const { tasks, runs, project, now, events = [] } = context;
  const standing = describeTaskStanding(task, { tasks, runs, project });
  const ownRuns = runs.filter(run => run.taskId === task.id);
  const done = task.state === TaskState.Done;
  const allowed = listTaskActions(task.state);
  const actions: CardAction[] = CARD_ACTIONS.filter(kind => allowed[kind]).map(kind => ({
    kind,
    label: BOARD_CARD_TEXT.actions[kind],
    secondary: kind === CARD_ACTIONS[0],
  }));
  return {
    id: task.id,
    title: task.title,
    description: task.description ?? null,
    state: task.state,
    url: buildTaskDetailsUrl(task.id),
    counters: standing.counters,
    active: standing.active
      ? { ...standing.active, elapsed: formatDuration(now - Date.parse(standing.active.since)) }
      : null,
    tests: findRunningTests(task.id, runs, events),
    hold: standing.hold,
    lastReason: !done && task.lastReason ? formatRepoPaths(task.lastReason) : null,
    // Work time: the task's runs laid over each other, without queues, pauses and nights; a run
    // still going counts until now, so the card ticks with the clock (run-9: it froze at the last read).
    elapsed: ownRuns.length
      ? formatDuration(measureWorkTime(ownRuns, new Date(now).toISOString()))
      : null,
    pullRequest: findPullRequest(task),
    actions,
    priority: task.priority,
    prioritizable: !done,
    manual: task.createdBy === 'human',
    dependants: done ? listDependants(task, tasks) : '',
  };
}

function findPullRequest(task: Task): BoardCardViewModel['pullRequest'] {
  if (!task.pr) return null;
  const label = task.pr.number
    ? `${BOARD_CARD_TEXT.pullRequest} #${task.pr.number} · ${task.pr.state}`
    : `${BOARD_CARD_TEXT.branch} ${task.pr.branch} · ${task.pr.state}`;
  return { label, url: task.pr.url ?? null };
}

/** Tasks that already build on a done task: reopening it affects them. */
function listDependants(task: Task, tasks: readonly Task[]): string {
  return tasks
    .filter(other => other.dependsOn.includes(task.id) && other.state !== TaskState.Created)
    .map(other => other.id)
    .join(', ');
}
