import type { ReviewChange } from '../models/my-bookings.model';

/** The values of the review as they were sent, by field, so a refusal shows only while the field still holds them (FE-ERR-03). */
export function buildSentReview(change: ReviewChange): Partial<Record<keyof ReviewChange, string>> {
  return {
    ...(change.rating === null ? {} : { rating: String(change.rating) }),
    comment: change.comment,
  };
}
