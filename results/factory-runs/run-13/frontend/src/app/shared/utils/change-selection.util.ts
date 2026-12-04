/**
 * The chosen keys of a table after `keys` become chosen or not: a row's key, or every row's for the
 * header's box. Returns a new list in the order the keys were chosen.
 */
export function changeSelection(
  selected: readonly string[],
  keys: readonly string[],
  chosen: boolean
): string[] {
  const rest = selected.filter(key => !keys.includes(key));
  return chosen ? [...rest, ...keys] : rest;
}
