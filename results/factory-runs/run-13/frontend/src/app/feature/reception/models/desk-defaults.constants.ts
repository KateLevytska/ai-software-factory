import { PRODUCT_CONFIG } from '@core/config/product.config';
import type { StayRange } from '@shared/models/stay-range.model';
import type { DeskCriteria } from './desk.model';

/** The period each value of `domain.desk.defaultPeriod` starts the list with; `none` lists every booking. */
const DEFAULT_STAYS: Readonly<Record<string, StayRange | null>> = { none: null };

/** The desk as it first opens: the product's default period (`domain.desk.defaultPeriod`), the first page, nothing else. */
export const EMPTY_DESK_CRITERIA: DeskCriteria = {
  stay: DEFAULT_STAYS[PRODUCT_CONFIG.domain.desk.defaultPeriod] ?? null,
  hotelId: null,
  roomId: null,
  statuses: [],
  guest: '',
  page: 1,
  bookingId: null,
};
