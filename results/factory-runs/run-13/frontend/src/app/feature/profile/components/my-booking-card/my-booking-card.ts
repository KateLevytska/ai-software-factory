import { Component, computed, input, output } from '@angular/core';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { Badge } from '@shared/ui/badge/badge';
import { BookingCard } from '@shared/ui/booking-card/booking-card';
import { Button } from '@shared/ui/button/button';
import { LinkButton } from '@shared/ui/link-button/link-button';
import { ReviewLeft } from '@shared/ui/review-left/review-left';
import { MY_BOOKINGS_TEXT, REVIEW_TEXT } from '../../models/my-bookings.constants';
import type { MyBookingCardViewModel } from '../../models/my-bookings.model';
import { AppRoute } from '@core/routing/app-route.enum';
import { buildBookingLink } from '@core/routing/build-booking-link.util';

/**
 * One booking of the customer's list (`ht-booking-card`): the photo or the default picture, the
 * hotel, the place, the dates, the nights and the guests in words, the state as a badge and the price.
 * «Деталі» is its filled action and reports which booking to open; «Змінити» (a link to the change
 * form) and «Скасувати» (reports which booking to cancel) are shown only when the API says the
 * booking may be changed or cancelled (BKG-LC-002); «Відгук» is shown only on a completed booking
 * without a review and «Відгук залишено» once it has one (BKG-REV-001); the page opens the dialogs.
 */
@Component({
  selector: 'ht-my-booking-card',
  imports: [Badge, BookingCard, Button, LinkButton, ReviewLeft],
  templateUrl: './my-booking-card.html',
  host: { class: 'contents' },
})
export class MyBookingCard {
  readonly booking = input.required<MyBookingCardViewModel>();
  readonly detailsRequested = output<string>();
  readonly cancelRequested = output<string>();
  readonly reviewRequested = output<string>();

  protected readonly text = MY_BOOKINGS_TEXT;
  protected readonly reviewText = REVIEW_TEXT;
  protected readonly secondary = ButtonVariant.Secondary;
  protected readonly danger = ButtonVariant.Danger;
  protected readonly detailsName = computed(() =>
    MY_BOOKINGS_TEXT.detailsOf(this.booking().hotelName)
  );
  protected readonly changeName = computed(() =>
    MY_BOOKINGS_TEXT.changeOf(this.booking().hotelName)
  );
  protected readonly cancelName = computed(() =>
    MY_BOOKINGS_TEXT.cancelOf(this.booking().hotelName)
  );
  protected readonly reviewName = computed(() => REVIEW_TEXT.actionOf(this.booking().hotelName));
  protected readonly changeLink = computed(() =>
    buildBookingLink(AppRoute.BookingChange, this.booking().id)
  );

  protected emitDetails(): void {
    this.detailsRequested.emit(this.booking().id);
  }

  protected emitReview(): void {
    this.reviewRequested.emit(this.booking().id);
  }

  protected emitCancel(): void {
    this.cancelRequested.emit(this.booking().id);
  }
}
