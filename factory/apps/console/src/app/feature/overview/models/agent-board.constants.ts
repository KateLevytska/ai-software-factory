import { BOARD_DONE_SHOWN } from '@shared/config/console.config';
import type { BoardColumnDefinition } from './agent-board.model';
import { TaskState } from '@contracts';

/** Text of the agent board (FE-TEXT-01). */
export const AGENT_BOARD_TEXT = {
  filterLabel: 'Show the tasks of one agent',
  archive: (count: number): string => `Archive (${count})`,
  search: 'Search tasks',
  searchPlaceholder: 'Words of a task or an agent: sign-in, qa-agent, F-02',
  all: 'All agents',
  stateFilter: 'Show the cards in a state',
  allStates: 'All states',
  idle: 'Idle',
  workingOn: 'Working on',
  next: 'Next:',
  noActivity: 'No activity yet',
  done: 'done',
  open: 'open',
  runs: 'runs',
  empty: 'No tasks',
  backlog: 'Backlog',
  backlogHint: 'tasks wait for their dependencies; each one comes to the board when it opens.',
} as const;

/**
 * Columns of the board, like a Jira board: each groups the task states of one stage.
 * CREATED is not on the board: it waits in the backlog until its dependencies are done
 * (run-3, case 20). REWORK is in "To do": the task waits for its next run; "In progress"
 * has only tasks an agent works on right now; "Testing" is QA on the running product (case 21).
 */
export const AGENT_BOARD_COLUMNS: readonly BoardColumnDefinition[] = [
  { id: 'todo', label: 'To do', states: [TaskState.Open, TaskState.Rework] },
  { id: 'progress', label: 'In progress', states: [TaskState.InProgress] },
  { id: 'checks', label: 'Checks and review', states: [TaskState.Validating, TaskState.Review] },
  { id: 'testing', label: 'Testing', states: [TaskState.ReadyToTest, TaskState.InTest] },
  { id: 'waiting', label: 'Waiting for you', states: [TaskState.Waiting] },
  { id: 'blocked', label: 'Blocked', states: [TaskState.Blocked, TaskState.Failed] },
  { id: 'done', label: 'Done', states: [TaskState.Done], shown: BOARD_DONE_SHOWN },
];
