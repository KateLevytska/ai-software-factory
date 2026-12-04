// How many hotels a receptionist serves (BKG-STAFF-001): `domain.staff.hotelsPerReceptionist` says `one` or `many`.
import { PRODUCT_CONFIG } from './product.config.ts';

/** Where a receptionist serves many hotels, a request that names hundreds has made a mistake. */
const MANY_HOTELS = 100;

const HOTEL_LIMITS = { one: 1, many: MANY_HOTELS } as const;

export const MAX_HOTELS_PER_RECEPTIONIST =
  HOTEL_LIMITS[PRODUCT_CONFIG.domain.staff.hotelsPerReceptionist];
