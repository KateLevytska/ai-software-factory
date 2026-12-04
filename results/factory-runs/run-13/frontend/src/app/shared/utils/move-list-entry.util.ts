/** The list with the entry of `id` moved by `offset` places (-1 up, 1 down); the same order when it is not there or has no such place. */
export function moveListEntry<Entry extends { readonly id: string }>(
  list: readonly Entry[],
  id: string,
  offset: number
): Entry[] {
  const from = list.findIndex(entry => entry.id === id);
  const to = from + offset;
  if (from < 0 || to < 0 || to >= list.length) return [...list];
  const moved = [...list];
  const [entry] = moved.splice(from, 1);
  moved.splice(to, 0, entry);
  return moved;
}
