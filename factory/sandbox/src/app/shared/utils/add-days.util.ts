/** Length of the date part of an ISO timestamp: YYYY-MM-DD. */
const ISO_DATE_LENGTH = 10;

/** Adds whole days to an ISO date (YYYY-MM-DD) without time-zone drift. */
export function addDays(iso: string, days: number): string {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, ISO_DATE_LENGTH);
}
