import { Component, computed, input, model, output, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormField, form, maxLength } from '@angular/forms/signals';
import { ButtonDirective } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { Rating } from 'primeng/rating';
import { Textarea } from 'primeng/textarea';
import { REVIEW_CONFIG } from '../../config/review.config';
import { ReviewDialogTexts } from '../../models/review-dialog-texts.model';
import { ReviewDraft } from '../../models/review-draft.model';
import { ReviewSubject } from '../../models/review-subject.model';
import { CoverPhoto } from '../cover-photo/cover-photo';
import { Icon } from '@shared/ui/icon/icon';

const EMPTY_REVIEW: ReviewDraft = { rating: null, comment: '' };

let nextId = 0;

/**
 * A review in a dialog (reference-frontend feedback dialog): the reviewed subject, `fields.ratingMax`
 * stars with "N/max", an apology at a low rating, an optional comment and Send — enabled once
 * there are stars or a comment. It emits the review; the page sends it, closes the dialog and
 * shows the toast. Closing it forgets the draft.
 */
@Component({
  selector: '__prefix__-review-dialog',
  imports: [Icon, DecimalPipe, FormField, ButtonDirective, Dialog, Rating, Textarea, CoverPhoto],
  templateUrl: './review-dialog.html',
})
export class ReviewDialog {
  readonly visible = model(false);
  readonly subject = input.required<ReviewSubject>();
  readonly texts = input.required<ReviewDialogTexts>();
  /** The review is being sent: Send waits. */
  readonly sending = input(false);
  readonly submitted = output<ReviewDraft>();

  protected readonly commentId = `__prefix__-review-comment-${nextId++}`;
  protected readonly stars = REVIEW_CONFIG.stars;
  protected readonly commentMaxLength = REVIEW_CONFIG.commentMaxLength;
  protected readonly draft = signal<ReviewDraft>(EMPTY_REVIEW);
  protected readonly reviewForm = form(this.draft, path => {
    maxLength(path.comment, REVIEW_CONFIG.commentMaxLength);
  });
  protected readonly rating = computed(() => this.draft().rating ?? 0);
  protected readonly ratingText = computed(() => this.texts().ratingOf(this.rating(), this.stars));
  protected readonly isLowRating = computed(
    () => this.rating() > 0 && this.rating() <= REVIEW_CONFIG.lowRating
  );
  protected readonly commentLength = computed(() => this.draft().comment.length);
  protected readonly canSend = computed(
    () =>
      (this.rating() > 0 || this.draft().comment.trim().length > 0) &&
      this.reviewForm().valid() &&
      !this.sending()
  );

  protected send(event: Event): void {
    event.preventDefault();
    if (!this.canSend()) return;
    this.submitted.emit({ rating: this.rating() || null, comment: this.draft().comment.trim() });
  }

  protected resetDraft(): void {
    this.draft.set(EMPTY_REVIEW);
  }
}
