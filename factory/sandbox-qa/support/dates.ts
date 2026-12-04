// Stays relative to today in the hotel's time zone (QA-DATA-03): the suite does not rot.
const HOTEL_ZONE = process.env['HOTEL_ZONE'] ?? 'Europe/Kyiv';

/** Today in the hotel's zone, YYYY-MM-DD (BKG-INV-004). */
export function getToday(zone = HOTEL_ZONE): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: zone }).format(new Date());
}

/** Length of the date part of an ISO timestamp: YYYY-MM-DD. */
const ISO_DATE_LENGTH = 10;

function addDays(start: string, days: number): string {
  const date = new Date(`${start}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, ISO_DATE_LENGTH);
}

/** A stay starting `fromToday` days after today (hotel zone) for `nights` nights. */
export function buildStay(options: { fromToday: number; nights: number }): {
  checkIn: string;
  checkOut: string;
} {
  const checkIn = addDays(getToday(), options.fromToday);
  return { checkIn, checkOut: addDays(checkIn, options.nights) };
}
