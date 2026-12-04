import { PRODUCT_CONFIG } from '@core/config/product.config';

/** Settings of the admin's hotels list (FE-STRUCT-11). */
export const ADMIN_HOTELS_CONFIG = {
  /** Hotels a page: the product's variable. */
  pageSize: PRODUCT_CONFIG.domain.pages.hotels,
} as const;
