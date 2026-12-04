// The one check of a stay, the count of its nights and the price of it (BKG-INV-003, BKG-INV-004):
// every feature that takes a period — the hotel's free rooms, a booking, a change — calls these.
import { Type } from '@sinclair/typebox';
import { buildFieldViolation } from './errors.ts';
import { PRODUCT_CONFIG } from './product.config.ts';
import { RuleId } from './rule-id.ts';

const {
  windowDays: WINDOW_DAYS,
  maxNights: MAX_NIGHTS,
  guestsMin: GUESTS_MIN,
  guestsMax: GUESTS_MAX,
} = PRODUCT_CONFIG.domain.stay;

const MS_PER_DAY = 86_400_000;
/** `YYYY-MM-DD`. */
const DATE_LENGTH = 'YYYY-MM-DD'.length;
const CENTS_PER_UNIT = 100;
const CENT_DIGITS = 2;

const CHECK_IN_PAST = 'Check-in cannot be in the past.';
const CHECK_IN_TOO_FAR = `Check-in can be at most ${WINDOW_DAYS} days ahead.`;
const CHECK_OUT_NOT_AFTER = 'Check-out must be after check-in.';
const STAY_TOO_LONG = `A stay can last up to ${MAX_NIGHTS} nights.`;

/**
 * A date of a stay: `YYYY-MM-DD`, a real day, and not of the year 0000, which PostgreSQL does not
 * have (a date it refuses is a 500, BE-ERR-02).
 */
export const StayDateField = Type.String({ format: 'date', pattern: '^(?!0000)' });

/** The party of a stay: `domain.stay.guestsMin` to `domain.stay.guestsMax` guests (BKG-INV-002 holds the upper bound against a room's capacity). */
export const GuestsField = Type.Integer({ minimum: GUESTS_MIN, maximum: GUESTS_MAX });

/** The date's midnight in UTC: dates are calendar days, so counting them is free of any zone's clock changes. */
const toDayNumber = (date: string): number => Date.parse(`${date}T00:00:00Z`) / MS_PER_DAY;

/** The nights between the check-in and the check-out date (the check-out day is not a night). */
export const countNights = (checkIn: string, checkOut: string): number =>
  toDayNumber(checkOut) - toDayNumber(checkIn);

/** The date `days` after the one given. */
const addDays = (date: string, days: number): string =>
  new Date((toDayNumber(date) + days) * MS_PER_DAY).toISOString().slice(0, DATE_LENGTH);

/** The stay as PostgreSQL's `daterange` text: half-open, so touching stays do not overlap (BKG-INV-001). */
export const buildStayRange = (checkIn: string, checkOut: string): string =>
  `[${checkIn},${checkOut})`;

/** The night that starts on the date, as a `daterange` text: `[date, date + 1)`. */
export const buildNightRange = (date: string): string => buildStayRange(date, addDays(date, 1));

/**
 * Whether the period is a stay the product books, `today` being the calendar day in the hotel's zone
 * (BKG-INV-004): a 422 at the field that is wrong, naming BKG-INV-003. The same check on every create and change.
 */
export function checkStay(today: string, checkIn: string, checkOut: string): void {
  if (checkIn < today) throw buildFieldViolation('checkIn', CHECK_IN_PAST, RuleId.BkgInv003);
  if (checkIn > addDays(today, WINDOW_DAYS))
    throw buildFieldViolation('checkIn', CHECK_IN_TOO_FAR, RuleId.BkgInv003);
  checkNights(checkIn, checkOut);
}

/** A stay of at least one night and at most `domain.stay.maxNights`: a 422 at `checkOut`. */
export function checkNights(checkIn: string, checkOut: string): void {
  if (checkOut <= checkIn)
    throw buildFieldViolation('checkOut', CHECK_OUT_NOT_AFTER, RuleId.BkgInv003);
  if (countNights(checkIn, checkOut) > MAX_NIGHTS)
    throw buildFieldViolation('checkOut', STAY_TOO_LONG, RuleId.BkgInv003);
}

/**
 * BKG-INV-002: a party of `domain.stay.guestsMin` guests up to the room's capacity — a 422 at `guests`
 * that names the capacity. Call it with the room locked: the capacity cannot change meanwhile.
 */
export function checkPartyFits(capacity: number, guests: number): void {
  if (guests >= GUESTS_MIN && guests <= capacity) return;
  throw buildFieldViolation(
    'guests',
    `This room takes ${GUESTS_MIN} to ${capacity} guests.`,
    RuleId.BkgInv002
  );
}

/** The price of a stay: nights × the price per night, as a decimal string — summed in cents, never as a float. */
export function computeStayPrice(pricePerNight: string, nights: number): string {
  const cents = Math.round(Number(pricePerNight) * CENTS_PER_UNIT) * nights;
  const whole = Math.trunc(cents / CENTS_PER_UNIT);
  return `${whole}.${String(cents % CENTS_PER_UNIT).padStart(CENT_DIGITS, '0')}`;
}
