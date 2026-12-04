import type { DeskCardViewModel, DeskListViewModel } from '../models/desk.model';

/** The list with one card replaced by its new version (the answer's), the others and the counts as they were. */
export function replaceDeskCard(
  list: DeskListViewModel,
  card: DeskCardViewModel
): DeskListViewModel {
  return { ...list, items: list.items.map(item => (item.id === card.id ? card : item)) };
}
