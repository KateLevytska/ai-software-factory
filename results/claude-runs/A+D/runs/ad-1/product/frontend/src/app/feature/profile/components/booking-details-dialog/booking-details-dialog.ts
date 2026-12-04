import { Component, computed, input, model } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Dialog } from 'primeng/dialog';
import { AppRoute } from '@core/routing/app-route.enum';
import { Booking } from '@shared/api/generated/api-models';
import { StatusBadge } from '@shared/ui/status-badge/status-badge';
import { MY_BOOKINGS_TEXT } from '../../models/profile.constants';
import { buildBookingCard } from '../../utils/build-booking-card.util';
import { buildRouteCommands } from '@core/routing/build-route-commands.util';

/** A booking's details (DEF-UI-05): the hotel and room, the stay, the guests, the state, the price, a rejection's reason. */
@Component({
  selector: 'ht-booking-details-dialog',
  imports: [DatePipe, RouterLink, Dialog, StatusBadge],
  template: `
    <p-dialog
      [(visible)]="visible"
      [modal]="true"
      [header]="text.detailsTitle"
      [dismissableMask]="true"
      styleClass="w-full max-w-lg"
      appendTo="body"
    >
      <dl class="grid grid-cols-1 gap-2 bg-canvas on-canvas sm:grid-cols-3">
        <dt class="text-text-secondary">{{ view().place }}</dt>
        <dd class="sm:col-span-2">{{ booking().roomName }} · {{ booking().roomCategory }}</dd>
        <dt class="text-text-secondary">{{ view().dates }}</dt>
        <dd class="sm:col-span-2">{{ view().party }}</dd>
        <dt class="text-text-secondary">{{ view().price }}</dt>
        <dd class="sm:col-span-2"><ht-status-badge [status]="booking().status" /></dd>
        @if (booking().reason; as reason) {
          <dt class="text-text-secondary">{{ text.reason }}</dt>
          <dd class="sm:col-span-2">{{ reason }}</dd>
        }
        @if (booking().decidedAt; as decided) {
          <dt class="text-text-secondary">{{ text.decidedAt }}</dt>
          <dd class="sm:col-span-2">{{ decided | date: 'medium' }}</dd>
        }
      </dl>
      <a
        class="mt-4 inline-block font-medium underline"
        [routerLink]="hotelLink()"
        (click)="visible.set(false)"
        >{{ text.hotelLink }}</a
      >
    </p-dialog>
  `,
})
export class BookingDetailsDialog {
  readonly visible = model(false);
  readonly booking = input.required<Booking>();

  protected readonly text = MY_BOOKINGS_TEXT;
  protected readonly view = computed(() => buildBookingCard(this.booking()));
  protected readonly hotelLink = computed(() =>
    buildRouteCommands(AppRoute.Hotels, this.booking().hotelId)
  );
}
