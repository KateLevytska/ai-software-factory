import type { ReviewCreate } from '@shared/api/generated/api-models';
import type { ReviewChange } from '../models/my-bookings.model';

/** The body of the review (BKG-REV-001): the stars and the trimmed comment, each only when it was filled in. */
export function buildReviewRequest(change: ReviewChange): ReviewCreate {
  const comment = change.comment.trim();
  return {
    ...(change.rating === null ? {} : { rating: change.rating }),
    ...(comment === '' ? {} : { comment }),
  };
}
