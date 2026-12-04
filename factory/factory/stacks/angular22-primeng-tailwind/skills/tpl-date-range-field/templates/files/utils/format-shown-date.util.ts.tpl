/** YYYY-MM-DD as the field shows it: DD.MM.YYYY. */
export function formatShownDate(isoDate: string): string {
  return isoDate.split('-').reverse().join('.');
}
