import { addDays } from '@shared/utils/add-days.util';
import { countNights } from '@shared/utils/count-nights.util';
import { StayRangeError } from '@shared/models/stay-range-error.enum';

/** Product limits of BKG-INV-003 for a stay (from the project's domain mapping). */
export interface StayRangeLimits {
  /** Today in the location time zone (see getTodayIn). */
  readonly today: string;
  readonly maxAdvanceDays: number;
  readonly maxNights: number;
}

/**
 * BKG-INV-003 for a stay [checkIn, checkOut): returns the first violated rule,
 * or null when the stay may be searched and booked. Shared by every stay form.
 */
export function findStayRangeError(
  checkIn: string,
  checkOut: string,
  limits: StayRangeLimits
): StayRangeError | null {
  if (!checkIn) return StayRangeError.CheckInRequired;
  if (!checkOut) return StayRangeError.CheckOutRequired;
  if (checkIn < limits.today) return StayRangeError.CheckInInPast;
  if (checkIn > addDays(limits.today, limits.maxAdvanceDays)) return StayRangeError.CheckInTooFar;
  if (checkOut <= checkIn) return StayRangeError.CheckOutNotAfterCheckIn;
  if (countNights(checkIn, checkOut) > limits.maxNights) return StayRangeError.StayTooLong;
  return null;
}
