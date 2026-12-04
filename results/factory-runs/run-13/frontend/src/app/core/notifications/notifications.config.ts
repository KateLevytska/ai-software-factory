import { PRODUCT_CONFIG } from '@core/config/product.config';

/** Settings of the notifications (FE-STRUCT-11). */
export const NOTIFICATIONS_CONFIG = {
  /** The unread count is read this often while the tab is shown (the architect's decision A-01 Q-2). */
  pollMs: 15_000,
  /** Notifications a page: the product's variable. */
  pageSize: PRODUCT_CONFIG.domain.pages.notifications,
  /** The first page of the API: counted from 0. */
  firstPage: 0,
  /** The skeleton rows drawn while the list loads. */
  skeletonCount: 3,
  /** The units a time «ago» is said in, the largest first, with their length in milliseconds. */
  agoUnits: [
    { unit: 'day', ms: 86_400_000 },
    { unit: 'hour', ms: 3_600_000 },
    { unit: 'minute', ms: 60_000 },
  ],
} as const;
