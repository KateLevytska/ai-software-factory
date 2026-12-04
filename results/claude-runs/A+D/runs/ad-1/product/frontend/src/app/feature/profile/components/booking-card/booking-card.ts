import { Component, computed, input, output } from '@angular/core';
import { ButtonDirective } from 'primeng/button';
import { Booking } from '@shared/api/generated/api-models';
import { Icon } from '@shared/ui/icon/icon';
import { MediaCard } from '@shared/ui/media-card/media-card';
import { StatusBadge } from '@shared/ui/status-badge/status-badge';
import { MY_BOOKINGS_TEXT } from '../../models/profile.constants';
import { buildBookingCard } from '../../utils/build-booking-card.util';

/** A booking of My bookings: its stay, state and price, and only the actions its state allows. */
@Component({
  selector: 'ht-booking-card',
  imports: [ButtonDirective, Icon, MediaCard, StatusBadge],
  template: `
    <ht-media-card [heading]="view().place" [photo]="booking().photoUrl">
      <p>{{ view().dates }}</p>
      <p class="text-text-secondary">{{ view().party }}</p>
      <div cardAside class="flex flex-col items-start gap-3 md:items-end">
        <ht-status-badge [status]="booking().status" [reason]="booking().reason" />
        <p class="font-heading text-subtitle font-semibold">{{ view().price }}</p>
        <div class="flex flex-wrap gap-2 md:justify-end">
          <button pButton type="button" [outlined]="true" (click)="details.emit()">
            {{ text.details }}
          </button>
          @if (booking().canChange) {
            <button pButton type="button" [outlined]="true" (click)="changeRequested.emit()">
              {{ text.change }}
            </button>
            <button
              pButton
              type="button"
              severity="danger"
              [outlined]="true"
              (click)="cancelRequested.emit()"
            >
              {{ text.cancel }}
            </button>
          }
          @if (booking().canReview) {
            <button pButton type="button" (click)="review.emit()">{{ text.review }}</button>
          } @else if (booking().hasReview) {
            <p class="flex items-center gap-1 text-success">
              <ht-icon name="check" />{{ text.reviewLeft }}
            </p>
          }
        </div>
      </div>
    </ht-media-card>
  `,
})
export class BookingCard {
  readonly booking = input.required<Booking>();
  readonly details = output<void>();
  readonly changeRequested = output<void>();
  readonly cancelRequested = output<void>();
  readonly review = output<void>();

  protected readonly text = MY_BOOKINGS_TEXT;
  protected readonly view = computed(() => buildBookingCard(this.booking()));
}
