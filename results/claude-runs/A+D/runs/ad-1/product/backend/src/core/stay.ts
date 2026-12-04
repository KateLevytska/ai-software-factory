// A stay `[checkIn, checkOut)` checked the same way on a search, a booking and a change
// (BKG-INV-003), "today" being the hotel's own date (BKG-INV-004).
import { addDays, countNights, isCalendarDate } from './dates.ts';
import { FieldViolation } from './errors.ts';
import { PRODUCT_CONFIG } from './product.config.ts';
import { RuleId } from './rule-id.ts';

export interface Stay {
  readonly checkIn: string;
  readonly checkOut: string;
}

const { windowDays, maxNights } = PRODUCT_CONFIG.domain.stay;

const TEXTS = {
  notADate: 'This is not a calendar date.',
  order: 'Check-out must be after check-in.',
  past: 'Check-in cannot be in the past.',
  tooFar: `Check-in can be at most ${windowDays} days ahead.`,
  tooLong: `A stay can last up to ${maxNights} nights.`,
  bothDates: 'Choose both the check-in and the check-out date.',
} as const;

/** The stay's first broken rule as a field error naming BKG-INV-003; nothing when it is valid. */
export function checkStay(stay: Stay, today: string): void {
  const fail = (field: keyof Stay, message: string): never => {
    throw new FieldViolation(field, message, RuleId.BkgInv003);
  };
  if (!isCalendarDate(stay.checkIn)) fail('checkIn', TEXTS.notADate);
  if (!isCalendarDate(stay.checkOut)) fail('checkOut', TEXTS.notADate);
  if (stay.checkOut <= stay.checkIn) fail('checkOut', TEXTS.order);
  if (stay.checkIn < today) fail('checkIn', TEXTS.past);
  if (stay.checkIn > addDays(today, windowDays)) fail('checkIn', TEXTS.tooFar);
  if (countNights(stay.checkIn, stay.checkOut) > maxNights) fail('checkOut', TEXTS.tooLong);
}

/** The stay of a filter when both of its dates are given; one date alone is 422 at the other. */
export function readOptionalStay(dates: Partial<Stay>, rule?: RuleId): Stay | undefined {
  const { checkIn, checkOut } = dates;
  if (checkIn === undefined && checkOut === undefined) return undefined;
  if (checkIn === undefined || checkOut === undefined)
    throw new FieldViolation(checkIn ? 'checkOut' : 'checkIn', TEXTS.bothDates, rule);
  return { checkIn, checkOut };
}

/**
 * The earliest and the latest "today" on Earth: a search over hotels of several zones accepts a
 * stay that is valid in one of them; each hotel's page and every booking check its own zone.
 */
export const EARLIEST_ZONE = 'Etc/GMT+12';
