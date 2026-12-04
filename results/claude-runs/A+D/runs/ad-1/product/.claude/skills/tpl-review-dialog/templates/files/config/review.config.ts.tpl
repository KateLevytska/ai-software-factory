import { PRODUCT_CONFIG } from '@core/config/product.config';

/** A review's limits (the domain's review rule, e.g. booking's BKG-REV-001). */
export const REVIEW_CONFIG = {
  stars: PRODUCT_CONFIG.fields.ratingMax,
  /** At this rating or lower the dialog apologises and asks what went wrong. */
  lowRating: 2,
  commentMaxLength: PRODUCT_CONFIG.domain.reviews.commentMaxLength,
} as const;
