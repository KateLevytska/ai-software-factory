import { PRODUCT_CONFIG } from '@core/config/product.config';

/** Settings of the home page (FE-STRUCT-11). */
export const HOME_CONFIG = {
  /** The most popular hotels the page shows (BKG-HOME-001). */
  popularLimit: PRODUCT_CONFIG.domain.pages.popularHotels,
  /** The cards the loading state shows: one mosaic's worth. */
  skeletonCount: 4,
  /** The heading's letters rise one after another, this far apart. */
  letterDelayMs: 40,
  /** The pause between one word's last letter and the next word's first. */
  wordGapMs: 80,
} as const;
