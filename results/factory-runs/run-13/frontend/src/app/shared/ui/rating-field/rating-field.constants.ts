import { PRODUCT_CONFIG } from '@core/config/product.config';

/** Texts of `ht-rating-field` (FE-TEXT-01), in the language of `identity.locale`. */
export const RATING_FIELD_TEXT = {
  /** The accessible name of one star: «4 із 5». */
  star: (stars: number, max: number) => `${stars} із ${max}`,
} as const;

/** The settings of the stars: from `fields.ratingMin` to `fields.ratingMax` (DEF-FLD-08). */
export const RATING_FIELD_CONFIG = {
  min: PRODUCT_CONFIG.fields.ratingMin,
  max: PRODUCT_CONFIG.fields.ratingMax,
} as const;

/** The classes of the parts of `ht-rating-field`, as its template draws them (FE-UI-05). */
export const RATING_FIELD_PARTS = {
  root: 'flex flex-col gap-1',
  group: 'flex items-center gap-1',
  star: 'grid size-control place-items-center rounded-control hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
  icon: 'size-6',
  score: 'ml-2 text-body font-semibold text-text',
  hint: 'min-h-5 text-body-sm text-text-secondary',
} as const;
