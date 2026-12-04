import type { AgentRole, TaskState } from '@contracts';
import type { BoardCardViewModel } from '@shared/models/board-card.model';

/** A column of the board and the task states it holds. */
export interface BoardColumnDefinition {
  readonly id: string;
  readonly label: string;
  readonly states: readonly TaskState[];
  /** The newest cards shown; the rest wait in the archive (Done). */
  readonly shown?: number;
}

/** One agent in the filter strip: what it does now, what is next and what it has done. */
export interface AgentChipViewModel {
  readonly role: AgentRole;
  readonly label: string;
  readonly selected: boolean;
  readonly working: boolean;
  readonly status: string;
  readonly lastAction: string;
  readonly totals: string;
}

export interface BoardColumnViewModel {
  readonly id: string;
  readonly label: string;
  readonly cards: readonly BoardCardViewModel[];
  /** Cards of the column not shown, in the archive. */
  readonly archived: number;
}

/** One task state in the filter, with the number of its cards. */
export interface StateChipViewModel {
  readonly state: TaskState;
  readonly label: string;
  readonly count: number;
  readonly selected: boolean;
  readonly disabled: boolean;
}
