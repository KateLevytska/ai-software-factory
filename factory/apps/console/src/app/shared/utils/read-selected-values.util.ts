/** The values of the options chosen in a multiple select. */
export function readSelectedValues(select: HTMLSelectElement): string[] {
  return Array.from(select.selectedOptions, option => option.value);
}
