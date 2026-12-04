import type { BoardCardViewModel } from '@shared/models/board-card.model';

/** A task it waits for, with its state as a label. */
export interface BacklogDependencyViewModel {
  readonly id: string;
  readonly url: string;
  readonly state: string;
}

/** One backlog row: a task in CREATED (run-3, case 20) on the same card as the board (case 39). */
export interface BacklogItemViewModel {
  readonly card: BoardCardViewModel;
  /** Dependencies that are not done yet; empty when the task is about to open. */
  readonly waitsFor: readonly BacklogDependencyViewModel[];
}
