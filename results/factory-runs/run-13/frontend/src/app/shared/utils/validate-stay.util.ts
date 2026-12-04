import { PRODUCT_CONFIG } from '@core/config/product.config';
import { StayErrorKind } from '../models/stay-error-kind.enum';
import { StayRange } from '../models/stay-range.model';
import { countStayNights } from './count-stay-nights.util';
import { findStayBounds } from './find-stay-bounds.util';
import { toIsoDate } from './to-iso-date.util';

/**
 * Checks a stay against BKG-INV-003 before anything is sent: check-out after check-in, check-in not
 * before `today` nor past the booking window, at most `domain.stay.maxNights` nights. No stay is
 * fine (a search without dates). The server stays the authority: it counts «today» in each hotel's
 * own zone (BKG-INV-004), and its 422 is shown at the dates as well.
 */
export function validateStay(stay: StayRange | null, today: Date): StayErrorKind | null {
  if (!stay) return null;
  const nights = countStayNights(stay);
  if (nights < 1) return StayErrorKind.Order;
  const bounds = findStayBounds(today);
  if (stay.checkIn < toIsoDate(bounds.min)) return StayErrorKind.Past;
  const tooFar = stay.checkIn > toIsoDate(bounds.max);
  return tooFar || nights > PRODUCT_CONFIG.domain.stay.maxNights ? StayErrorKind.Limits : null;
}
