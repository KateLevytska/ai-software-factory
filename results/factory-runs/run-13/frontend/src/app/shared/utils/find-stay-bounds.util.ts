import { PRODUCT_CONFIG } from '@core/config/product.config';
import { StayBounds } from '../models/stay-bounds.model';

/** The days a stay can begin on (BKG-INV-003): from `today` to `today + domain.stay.windowDays`, at midnight of the local date. */
export function findStayBounds(today: Date): StayBounds {
  const min = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const max = new Date(
    min.getFullYear(),
    min.getMonth(),
    min.getDate() + PRODUCT_CONFIG.domain.stay.windowDays
  );
  return { min, max };
}
