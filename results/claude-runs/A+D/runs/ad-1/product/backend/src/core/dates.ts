// Calendar dates of a stay (`YYYY-MM-DD`, the hotel's own dates, BKG-INV-004) and the instant of a
// local time in a zone. Pure: what changes comes in as an argument (BE-CQ-09).

const MS_PER_MINUTE = 60_000;
const MINUTES_PER_HOUR = 60;
const MS_PER_DAY = 86_400_000;
const ISO_DATE_LENGTH = 10;

const toUtcMidnight = (date: string): number => Date.parse(`${date}T00:00:00Z`);

/** The date `days` days after `date` (negative: before). */
export function addDays(date: string, days: number): string {
  return new Date(toUtcMidnight(date) + days * MS_PER_DAY).toISOString().slice(0, ISO_DATE_LENGTH);
}

/** Nights of a half-open stay `[checkIn, checkOut)`, counted by dates (a DST change changes nothing). */
export function countNights(checkIn: string, checkOut: string): number {
  return Math.round((toUtcMidnight(checkOut) - toUtcMidnight(checkIn)) / MS_PER_DAY);
}

/** How far the zone's wall clock is ahead of UTC at an instant, in ms. */
function readZoneOffset(zone: string, at: number): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
  }).formatToParts(at);
  const readPart = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find(item => item.type === type)?.value);
  const wall = Date.UTC(
    readPart('year'),
    readPart('month') - 1,
    readPart('day'),
    readPart('hour'),
    readPart('minute')
  );
  return wall - Math.floor(at / MS_PER_MINUTE) * MS_PER_MINUTE;
}

/** The instant of a local date and time (`HH:mm`) in a time zone, e.g. a hotel's check-in. */
export function toZonedInstant(date: string, time: string, zone: string): Date {
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  const wall = toUtcMidnight(date) + (hours * MINUTES_PER_HOUR + minutes) * MS_PER_MINUTE;
  const firstGuess = wall - readZoneOffset(zone, wall);
  return new Date(wall - readZoneOffset(zone, firstGuess));
}

/**
 * Whether the server accepts the time zone (DEF-FORM-01): an IANA zone the runtime knows, its
 * current name or an alias of it (`Europe/Kyiv` and `Europe/Kiev` alike), never an invented one.
 */
export function isKnownTimeZone(zone: string): boolean {
  try {
    return Boolean(new Intl.DateTimeFormat('en', { timeZone: zone }).resolvedOptions().timeZone);
  } catch (error) {
    if (error instanceof RangeError) return false;
    throw error;
  }
}

/** Whether a string is a real calendar date, not only its shape (2027-02-30 is not). */
export function isCalendarDate(date: string): boolean {
  const time = toUtcMidnight(date);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(date);
}
