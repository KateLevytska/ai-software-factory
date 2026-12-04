// Validity of a stay [checkIn, checkOut) of hotel-local dates (BKG-INV-003):
// the same rule for searching and for booking. Pure, so it is tested directly.
import { RuleViolation } from './errors.ts';
import { RuleId } from './rule-id.ts';

export interface StayLimits {
  /** Today in the hotel's time zone (BKG-INV-004), YYYY-MM-DD. */
  readonly today: string;
  readonly maxAdvanceDays: number;
  readonly maxNights: number;
}

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

/** Days since the epoch of a calendar date; counting dates, so DST never changes the result. */
function toDayNumber(date: string): number {
  const match = DATE.exec(date);
  if (!match) throw new RuleViolation(`"${date}" is not a date (YYYY-MM-DD).`, RuleId.BkgInv003);
  const [, year, month, day] = match;
  const ms = Date.UTC(Number(year), Number(month) - 1, Number(day));
  if (new Intl.DateTimeFormat('en-CA', { timeZone: 'UTC' }).format(ms) !== date)
    throw new RuleViolation(`"${date}" is not a calendar date.`, RuleId.BkgInv003);
  return ms / DAY_MS;
}

export function countNightsBetween(checkIn: string, checkOut: string): number {
  return toDayNumber(checkOut) - toDayNumber(checkIn);
}

/** Throws a RuleViolation naming BKG-INV-003 with the same messages the client shows. */
export function checkStay(checkIn: string, checkOut: string, limits: StayLimits): void {
  const start = toDayNumber(checkIn);
  const today = toDayNumber(limits.today);
  if (start < today) throw new RuleViolation('Check-in cannot be in the past.', RuleId.BkgInv003);
  if (start > today + limits.maxAdvanceDays)
    throw new RuleViolation(
      `Bookings open up to ${limits.maxAdvanceDays} days ahead.`,
      RuleId.BkgInv003
    );
  const nights = countNightsBetween(checkIn, checkOut);
  if (nights < 1) throw new RuleViolation('Choose at least one night.', RuleId.BkgInv003);
  if (nights > limits.maxNights)
    throw new RuleViolation(`A stay can last up to ${limits.maxNights} nights.`, RuleId.BkgInv003);
}
