import { TabKey } from './tab-key.enum';

/** Where each key of a tab list leads from the tab at `index` of `count`: the arrows wrap round, Home and End jump to the ends. */
export const TAB_KEY_MOVES: Record<TabKey, (index: number, count: number) => number> = {
  [TabKey.Next]: (index, count) => (index + 1) % count,
  [TabKey.Previous]: (index, count) => (index - 1 + count) % count,
  [TabKey.First]: () => 0,
  [TabKey.Last]: (_index, count) => count - 1,
};
