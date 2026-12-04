// Stays computed from today in the hotels' zone (QA-DATA-03): the suite never rots.

/** The zone the suite's hotels are created in. */
export const HOTEL_ZONE = 'Europe/Kyiv';

const MS_PER_DAY = 86_400_000;
const ISO_DATE_LENGTH = 10;

export interface Stay {
  readonly checkIn: string;
  readonly checkOut: string;
}

/** Today's calendar date in the hotels' zone, YYYY-MM-DD. */
export function getToday(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: HOTEL_ZONE }).format(new Date());
}

/** The calendar date `days` after `date` (before, when negative). */
export function addDays(date: string, days: number): string {
  const moment = Date.parse(`${date}T00:00:00Z`) + days * MS_PER_DAY;
  return new Date(moment).toISOString().slice(0, ISO_DATE_LENGTH);
}

/** A stay that starts `fromToday` days after today and lasts `nights` nights. */
export function buildStay(options: { fromToday: number; nights: number }): Stay {
  const checkIn = addDays(getToday(), options.fromToday);
  return { checkIn, checkOut: addDays(checkIn, options.nights) };
}
