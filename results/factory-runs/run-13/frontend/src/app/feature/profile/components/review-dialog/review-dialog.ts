import { Component, computed, input, linkedSignal, model, output } from '@angular/core';
import { FormField, form, maxLength } from '@angular/forms/signals';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import type { Photo } from '@shared/api/generated/api-models';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { ScoreVariant } from '@shared/models/score-variant.enum';
import type { ScoreText } from '@shared/models/score-text.model';
import { validateServerRefusal } from '@shared/validators/validate-server-refusal.validator';
import { submitValidForm } from '@shared/utils/submit-valid-form.util';
import { Alert } from '@shared/ui/alert/alert';
import { Button } from '@shared/ui/button/button';
import { Dialog } from '@shared/ui/dialog/dialog';
import { RatingField } from '@shared/ui/rating-field/rating-field';
import { ReviewForm } from '@shared/ui/review-form/review-form';
import { Score } from '@shared/ui/score/score';
import { TextArea } from '@shared/ui/text-area/text-area';
import { REVIEW_TEXT } from '../../models/my-bookings.constants';
import type { ReviewChange, ReviewRefusals } from '../../models/my-bookings.model';
import { ReviewDialogView } from '../../models/review-dialog-view.enum';
import { REVIEW_CONFIG } from '../../my-bookings.config';

const EMPTY_REVIEW: ReviewChange = { rating: null, comment: '' };

/**
 * The review of a completed stay in a dialog (`ht-dialog`, `ht-review-form`; UC-11, BKG-REV-001): the
 * hotel with its photo, place and score, `fields.ratingMax` stars with an apology at 1–2, and a
 * comment with its counter to `domain.reviews.commentMaxLength`. «Надіслати» is the main action,
 * enabled once there are stars or a comment and busy while the request runs (DEF-FLD-10); what was
 * typed stays when a request fails. The page owns the request and the booking (FE-SPLIT-04).
 */
@Component({
  selector: 'ht-review-dialog',
  imports: [Alert, Button, Dialog, FormField, RatingField, ReviewForm, Score, TextArea],
  templateUrl: './review-dialog.html',
  host: { class: 'contents' },
})
export class ReviewDialog {
  readonly open = model(false);
  /** The booking reviewed: another one opens an empty form. */
  readonly bookingId = input.required<string>();
  readonly hotelName = input.required<string>();
  readonly place = input.required<string>();
  readonly photo = input<Photo | null>(null);
  /** The hotel's score in words; none while the hotel has no review or it is not read yet. */
  readonly score = input<ScoreText | null>(null);
  readonly view = input(ReviewDialogView.Form);
  /** The request runs: the action is busy and the dialog stays open. */
  readonly busy = input(false);
  /** What the app says of a failed request; none while there was none. */
  readonly failure = input<string | null>(null);
  /** The fields the server refused, each with the value sent: shown at the field until it changes (FE-ERR-03). */
  readonly refusals = input<ReviewRefusals>({});
  readonly submitted = output<ReviewChange>();

  protected readonly text = REVIEW_TEXT;
  protected readonly views = ReviewDialogView;
  protected readonly secondary = ButtonVariant.Secondary;
  protected readonly compactScore = ScoreVariant.Compact;
  protected readonly limit = PRODUCT_CONFIG.domain.reviews.commentMaxLength;
  protected readonly model = linkedSignal<string, ReviewChange>({
    source: this.bookingId,
    computation: () => EMPTY_REVIEW,
  });
  protected readonly reviewForm = form(this.model, path => {
    validateServerRefusal(path.rating, () => this.refusals().rating ?? null);
    validateServerRefusal(path.comment, () => this.refusals().comment ?? null);
    maxLength(path.comment, PRODUCT_CONFIG.domain.reviews.commentMaxLength, {
      message: REVIEW_TEXT.commentTooLong,
    });
  });
  /** Stars alone and a comment alone are sent; with neither the action is off (BKG-REV-001). */
  protected readonly canSend = computed(() => {
    const { rating, comment } = this.model();
    return (rating !== null || comment.trim() !== '') && !this.reviewForm().invalid();
  });
  protected readonly apology = computed(() => {
    const { rating } = this.model();
    return rating !== null && rating <= REVIEW_CONFIG.apologyMaxRating
      ? REVIEW_TEXT.apology
      : undefined;
  });
  protected readonly limitHint = computed(() =>
    this.model().comment.length >= this.limit ? REVIEW_TEXT.limitHint : undefined
  );
  protected readonly heading = computed(() =>
    this.view() === ReviewDialogView.Conflict ? REVIEW_TEXT.conflictHeading : REVIEW_TEXT.title
  );

  protected async onSubmit(): Promise<void> {
    if (!this.canSend() || this.busy()) return;
    await submitValidForm(this.reviewForm, () => this.submitted.emit(this.model()));
  }

  protected close(): void {
    this.open.set(false);
  }
}
