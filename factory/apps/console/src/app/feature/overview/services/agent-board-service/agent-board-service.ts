import { TaskState } from '@contracts';
import { Service } from '@angular/core';
import type { AgentRole, ProjectSummary, Run, Task } from '@contracts';
import { buildBoardCard, type BoardCardContext } from '@shared/utils/build-board-card.util';
import { describeEvent } from '@shared/utils/describe-event.util';
import { isMatchingTask } from '@shared/utils/is-matching-task.util';
import { listNewestTasks } from '@shared/utils/list-newest-tasks.util';
import { describeTaskStanding } from '@shared/utils/describe-task-standing.util';
import type { AgentActivityViewModel } from '@shared/models/agent-activity.model';
import { AGENT_ROLE_PRESENTATION } from '@shared/models/agent-role.constants';
import { BOARD_STATES, TASK_STATE_PRESENTATION } from '@shared/models/task-state.constants';
import { AGENT_BOARD_COLUMNS, AGENT_BOARD_TEXT } from '../../models/agent-board.constants';
import type {
  AgentChipViewModel,
  BoardColumnViewModel,
  StateChipViewModel,
} from '../../models/agent-board.model';

const OPEN_STATES = new Set<TaskState>([TaskState.Open, TaskState.Rework]);
const TEXT = AGENT_BOARD_TEXT;

/** What the agent strip is built from. */
export interface AgentStripInput {
  readonly activity: readonly AgentActivityViewModel[];
  readonly tasks: readonly Task[];
  readonly runs: readonly Run[];
  readonly project: Pick<ProjectSummary, 'running' | 'limits' | 'concurrency'>;
  readonly agent: AgentRole | null;
}

/** Which cards the board shows: the chosen agent, states and search words (run-3, cases 7, 38). */
export interface BoardFilter {
  readonly agent: AgentRole | null;
  readonly states: readonly TaskState[];
  readonly query: string;
}

/**
 * The agent board as data (thesis 3.6): the strip of agents, the state chips and the columns of
 * cards. Pure functions of their input; the component only shows them (run-3, case 59).
 */
@Service()
export class AgentBoardService {
  /** One chip per agent: what it does now, what is next and what it has done. */
  buildChips(input: AgentStripInput): AgentChipViewModel[] {
    return input.activity.map(activity => this.findChip(activity, input));
  }

  /** The tasks of an agent: it owns them or has run on them (reviewers, QA); every task for null. */
  filterByAgent(tasks: readonly Task[], runs: readonly Run[], agent: AgentRole | null): Task[] {
    if (agent === null) return [...tasks];
    const touched = new Set(runs.filter(run => run.role === agent).map(run => run.taskId));
    return tasks.filter(task => task.role === agent || touched.has(task.id));
  }

  /** One chip per task state, always all of them, with the number of its cards. */
  buildStateChips(tasks: readonly Task[], chosen: readonly TaskState[]): StateChipViewModel[] {
    return BOARD_STATES.map(state => {
      const count = tasks.filter(task => task.state === state).length;
      const selected = chosen.includes(state);
      // A state without cards cannot be chosen; a chosen one stays clickable so it can be cleared.
      return {
        state,
        label: TASK_STATE_PRESENTATION[state].label,
        count,
        selected,
        disabled: count === 0 && !selected,
      };
    });
  }

  /** The columns of the board with the cards the filter lets through. */
  buildColumns(context: BoardCardContext, filter: BoardFilter): BoardColumnViewModel[] {
    const shown = this.filterByAgent(context.tasks, context.runs, filter.agent)
      .filter(task => filter.states.length === 0 || filter.states.includes(task.state))
      .filter(task => isMatchingTask(task, filter.query, context.runs));
    return AGENT_BOARD_COLUMNS.map(column => {
      const inColumn = shown.filter(task => column.states.includes(task.state));
      const cards = column.shown ? listNewestTasks(inColumn).slice(0, column.shown) : inColumn;
      return {
        id: column.id,
        label: column.label,
        cards: cards.map(task => buildBoardCard(task, context)),
        archived: inColumn.length - cards.length,
      };
    });
  }

  private findChip(activity: AgentActivityViewModel, input: AgentStripInput): AgentChipViewModel {
    const working = activity.working.length > 0;
    return {
      role: activity.role,
      label: AGENT_ROLE_PRESENTATION[activity.role].label,
      selected: input.agent === activity.role,
      working,
      status: working
        ? `${TEXT.workingOn} ${activity.working.join(', ')}`
        : this.describeIdle(activity.role, input),
      lastAction: activity.lastEvent ? describeEvent(activity.lastEvent) : TEXT.noActivity,
      totals: `${activity.doneTasks} ${TEXT.done} · ${activity.openTasks} ${TEXT.open} · ${activity.runs} ${TEXT.runs}`,
    };
  }

  /** What is next for an idle agent, and why it waits. */
  private describeIdle(role: AgentRole, input: AgentStripInput): string {
    const { tasks, runs, project } = input;
    const next =
      tasks.find(task => task.role === role && OPEN_STATES.has(task.state)) ??
      tasks.find(task => task.role === role && task.state === TaskState.Created);
    if (!next) return TEXT.idle;
    const hold = describeTaskStanding(next, { tasks, runs, project }).hold;
    if (!hold) return `${TEXT.next} ${next.id}`;
    return `${TEXT.next} ${next.id} · ${hold.label.charAt(0).toLowerCase()}${hold.label.slice(1)}`;
  }
}
