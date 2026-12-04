import { PRODUCT_CONFIG } from '@core/config/product.config';

/** The profile photo a user may choose (DEF-ACC-11, DEF-IMG-01): the product's photo settings. */
export const PROFILE_PHOTO_CONFIG = {
  types: PRODUCT_CONFIG.photos.formats,
  /** The file chooser offers what the server accepts. */
  accept: PRODUCT_CONFIG.photos.formats.join(','),
  maxBytes: PRODUCT_CONFIG.photos.maxUploadBytes,
  /** Size of the shown photo (px), for NgOptimizedImage; CSS sets the same. */
  shownSize: 192,
} as const;
