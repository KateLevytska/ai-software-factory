import { PRODUCT_CONFIG } from '@core/config/product.config';

const MS_PER_SECOND = 1000;

/** Settings of the session (DEF-SEC-03). */
export const AUTH_CONFIG = {
  /** The one `localStorage` key of the session; only SessionService reads it (FE-AUTH-04). */
  storageKey: 'ht.session',
  /** The access token is refreshed this long before it expires. */
  refreshBeforeExpiryMs: PRODUCT_CONFIG.security.tokenRefreshBeforeExpirySeconds * MS_PER_SECOND,
} as const;
