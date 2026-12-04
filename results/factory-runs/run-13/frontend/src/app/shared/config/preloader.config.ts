import { PRODUCT_CONFIG } from '@core/config/product.config';

/**
 * The page preloader: it shows after a short wait so a quick answer flashes nothing, stays long
 * enough to be seen, and fades while the content fades in. The pulse of the brand mark's halves is
 * drawn by the template's own classes (`animate-preloader-pulse`).
 */
export const PRELOADER_CONFIG = {
  showDelayMs: PRODUCT_CONFIG.ui.loader.delayMs,
  minVisibleMs: PRODUCT_CONFIG.ui.loader.minimumMs,
  fadeMs: 300,
} as const;
