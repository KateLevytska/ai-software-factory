import { PRODUCT_CONFIG } from '@core/config/product.config';
import { StayLimits } from '@shared/models/stay-limits.model';

/** The first and the last day a stay may start (BKG-INV-003): today and the booking window's end. */
export function buildStayLimits(now: Date): StayLimits {
  const minDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const maxDate = new Date(minDate);
  maxDate.setDate(maxDate.getDate() + PRODUCT_CONFIG.domain.stay.windowDays);
  return { minDate, maxDate };
}
