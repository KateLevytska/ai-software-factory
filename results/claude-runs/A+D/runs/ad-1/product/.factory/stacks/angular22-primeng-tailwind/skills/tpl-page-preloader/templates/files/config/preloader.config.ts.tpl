import { PRODUCT_CONFIG } from '@core/config/product.config';
import { toPublicUrl } from '@core/config/to-public-url.util';

/**
 * The page preloader: it shows after a short wait so a quick answer flashes nothing, stays long
 * enough to be seen, and fades while the content fades in. It pulses the brand's own logo, read from
 * PRODUCT_CONFIG.brand (product.variables.yaml): a new logo needs no change of code.
 */
export const PRELOADER_CONFIG = {
  showDelayMs: PRODUCT_CONFIG.ui.loader.delayMs,
  minVisibleMs: PRODUCT_CONFIG.ui.loader.minimumMs,
  fadeMs: 300,
  pulseMs: 1500,
  logoSrc: toPublicUrl(PRODUCT_CONFIG.brand.logo),
  /** The logo file's own size for NgOptimizedImage, read from it by the Factory; CSS sets its height. */
  logoSize: PRODUCT_CONFIG.brand.logoSize,
} as const;
