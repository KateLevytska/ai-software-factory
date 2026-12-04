import { PRODUCT_CONFIG } from '@core/config/product.config';
import { parseRoomsBuckets } from './utils/parse-rooms-buckets.util';

/** Settings of the hotel's page (FE-STRUCT-11). */
export const HOTEL_CONFIG = {
  /** The counts of rooms the search offers: the product's variable. */
  rooms: parseRoomsBuckets(PRODUCT_CONFIG.domain.stay.roomsBuckets),
  /** The stepper's value for «no number of rooms chosen»: the API is not asked for a bucket. */
  roomsNotChosen: 0,
  /** The rooms asked at once: the most the API gives a page (contract `ListSize`). */
  roomsSize: 100,
  /** The skeleton cards drawn while the rooms are searched. */
  skeletonCount: 3,
} as const;
