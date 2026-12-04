import { PRODUCT_CONFIG } from '@core/config/product.config';

/** Settings of the front desk's list (FE-STRUCT-11). */
export const RECEPTION_CONFIG = {
  /** Bookings a page: the product's variable. */
  pageSize: PRODUCT_CONFIG.domain.pages.desk,
  /** The skeleton cards drawn while the bookings load. */
  skeletonCount: 6,
} as const;
