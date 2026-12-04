import { TAB_KEY_MOVES } from '../models/tab-key.constants';

const MOVES = new Map(Object.entries(TAB_KEY_MOVES));

/**
 * The index of the tab a key of a tab list leads to: the arrows step by one and wrap round, Home and
 * End jump to the first and the last. A key that does not move the choice returns null.
 */
export function findTabAfterKey(key: string, index: number, count: number): number | null {
  return count > 0 ? (MOVES.get(key)?.(index, count) ?? null) : null;
}
