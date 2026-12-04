import type { FailureTexts } from '@core/errors/failure-texts.model';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { REVIEW_TEXT } from './my-bookings.constants';
import type { ReviewChange } from './my-bookings.model';

/** What the app says at each field of the review the server refused (DEF-FLD-09): its own text, never the server's words. */
export const REVIEW_REFUSAL_KIND: Record<keyof ReviewChange, AccountErrorKind> = {
  rating: AccountErrorKind.ReviewRatingRefused,
  comment: AccountErrorKind.ReviewCommentRefused,
};

/** What the dialog says of a failed request that no field explains (FE-ERR-05). */
export const REVIEW_FAILURE_TEXTS: FailureTexts = { fallback: REVIEW_TEXT.failedHint };
