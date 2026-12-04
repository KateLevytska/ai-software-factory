import { Component, input, output } from '@angular/core';
import { ButtonDirective } from 'primeng/button';
import { Booking } from '@shared/api/generated/api-models';
import { LoadStatus } from '@shared/models/load-status.enum';
import { AlertMessage } from '@shared/ui/alert-message/alert-message';
import { MY_BOOKINGS_TEXT } from '../../models/profile.constants';
import { BookingCard } from '../booking-card/booking-card';

/** The bookings of the chosen tab in their states (FE-ERR-02): a card per booking and its actions. */
@Component({
  selector: 'ht-my-bookings-list',
  imports: [ButtonDirective, AlertMessage, BookingCard],
  template: `
    @switch (status()) {
      @case (loadStatus.Loading) {
        <div class="h-40 animate-pulse bg-border motion-reduce:animate-none" role="status"></div>
      }
      @case (loadStatus.Failed) {
        <div class="flex items-center gap-4 bg-canvas p-4 on-canvas" role="alert">
          <p>{{ text.failed }}</p>
          <button pButton type="button" [outlined]="true" (click)="retried.emit()">
            {{ text.retry }}
          </button>
        </div>
      }
      @case (loadStatus.Empty) {
        <p class="bg-canvas p-4 on-canvas">{{ text.empty }}</p>
      }
      @default {
        @for (item of items(); track item.id) {
          <ht-booking-card
            [booking]="item"
            (details)="detailsRequested.emit(item)"
            (changeRequested)="changeRequested.emit(item)"
            (cancelRequested)="cancelRequested.emit(item)"
            (review)="reviewRequested.emit(item)"
          />
        }
      }
    }
    <div class="bg-canvas on-canvas"><ht-alert-message [text]="message()" /></div>
  `,
  host: { class: 'flex flex-col gap-4' },
})
export class MyBookingsList {
  readonly status = input.required<LoadStatus>();
  readonly items = input<readonly Booking[]>([]);
  readonly message = input<string | null>(null);
  readonly retried = output<void>();
  readonly detailsRequested = output<Booking>();
  readonly changeRequested = output<Booking>();
  readonly cancelRequested = output<Booking>();
  readonly reviewRequested = output<Booking>();

  protected readonly text = MY_BOOKINGS_TEXT;
  protected readonly loadStatus = LoadStatus;
}
