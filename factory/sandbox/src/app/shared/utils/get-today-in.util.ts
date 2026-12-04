/**
 * Today's date (YYYY-MM-DD) in the location time zone, not the browser's
 * (BKG-INV-004). A pure helper (FE-CQ-10): the caller passes the current time.
 */
export function getTodayIn(timeZone: string, now: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}
