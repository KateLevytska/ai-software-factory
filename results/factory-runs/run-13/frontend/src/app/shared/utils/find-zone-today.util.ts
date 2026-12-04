/**
 * The calendar day «today» is in a hotel's own time zone (BKG-INV-004), as a date at local midnight —
 * the form `findStayBounds` and `validateStay` take. Near midnight the browser's day and the hotel's
 * differ; the server counts the hotel's. Without a zone (the hotel has not come yet) it is the browser's.
 */
export function findZoneToday(now: Date, timeZone: string | undefined): Date {
  if (timeZone === undefined) return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const read = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find(part => part.type === type)?.value);
  return new Date(read('year'), read('month') - 1, read('day'));
}
