/**
 * The banner of the home page (pattern home-showcase): brand.photos → hero-background, read from
 * PRODUCT_CONFIG (product.variables.yaml, never typed here), and when its parts enter (reference
 * reference-landing: letters 45 ms apart, then the lead and the actions).
 */
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { toPublicUrl } from '@core/config/to-public-url.util';
import { toPhotoFocus } from '../cover-photo/to-photo-focus.util';

const PHOTO = PRODUCT_CONFIG.brand.photos['hero-background'];

export const HERO_BANNER_CONFIG = {
  photoSrc: toPublicUrl(PHOTO.file),
  /** The side of the photo kept in view: brand.photos → hero-background's focus. */
  photoFocus: toPhotoFocus(PHOTO.focus),
  /** The heading starts once the page has painted. */
  headingStartMs: 200,
  /** Each letter of the heading rises this much later than the one before. */
  letterStepMs: 45,
  /** The lead, then the actions, follow the heading. */
  leadDelayMs: 1800,
  actionsDelayMs: 2300,
} as const;
