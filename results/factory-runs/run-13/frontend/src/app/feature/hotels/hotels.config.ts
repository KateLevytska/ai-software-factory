import { PRODUCT_CONFIG } from '@core/config/product.config';

/** Settings of the hotels list (FE-STRUCT-11). */
export const HOTELS_CONFIG = {
  /** Hotels a page: the product's variable. */
  pageSize: PRODUCT_CONFIG.domain.pages.hotels,
  /** How many destinations the choice offers: the most the API gives a page (contract `ListSize`). */
  destinationsSize: 100,
  /** The skeleton cards drawn while a search runs. */
  skeletonCount: 4,
} as const;
