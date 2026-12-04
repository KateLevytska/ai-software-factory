import { ISO_DATE_PATTERN } from '@shared/config/format-patterns.config';
import type { StayRange } from '@shared/models/stay-range.model';

/** The stay an address names: both days, each written as the API takes it; one date without the other, or a day written wrongly, is no stay. */
export function readStayRange(checkIn: string | null, checkOut: string | null): StayRange | null {
  const isStay =
    checkIn !== null &&
    checkOut !== null &&
    [checkIn, checkOut].every(day => ISO_DATE_PATTERN.test(day));
  return isStay ? { checkIn, checkOut } : null;
}
