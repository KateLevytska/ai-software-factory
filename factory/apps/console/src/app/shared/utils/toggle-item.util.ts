/** The list with the item removed when it is there, or added at the end when it is not. */
export function toggleItem<T>(items: readonly T[], item: T): T[] {
  return items.includes(item) ? items.filter(other => other !== item) : [...items, item];
}
