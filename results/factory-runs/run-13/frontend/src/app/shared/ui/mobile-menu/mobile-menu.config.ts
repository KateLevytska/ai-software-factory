import { PRODUCT_CONFIG } from '@core/config/product.config';

/** The screens the menu fills: up to this width (px) it is the whole screen, above it a panel (`ui.menu.fullScreenMaxPx`). */
export const MOBILE_MENU_CONFIG = {
  fullScreenQuery: `(max-width: ${PRODUCT_CONFIG.ui.menu.fullScreenMaxPx}px)`,
} as const;
