import { Component, input, model, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonDirective } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { AppRoute } from '@core/routing/app-route.enum';
import { CoverPhoto } from '@shared/ui/cover-photo/cover-photo';
import { Icon } from '@shared/ui/icon/icon';
import { HOTEL_DETAILS_TEXT } from '../../models/hotel-details.constants';
import { OfferView } from '../../models/offer-view.model';
import { RoomBookingForm } from '../room-booking-form/room-booking-form';
import { buildRouteCommands } from '@core/routing/build-route-commands.util';

/**
 * A room's details with every photo and the real Book (BKG-RES-001); a customer without a phone
 * gives one here (the owner's decision). The page sends the booking and says how it went.
 */
@Component({
  selector: 'ht-room-dialog',
  imports: [RouterLink, ButtonDirective, Dialog, CoverPhoto, Icon, RoomBookingForm],
  templateUrl: './room-dialog.html',
})
export class RoomDialog {
  readonly visible = model(false);
  readonly offer = input.required<OfferView>();
  /** The account has no phone: the dialog asks for it. */
  readonly needsPhone = input(false);
  /** A visitor sees the room in full; Book then asks them to sign in (the page's dialog). */
  readonly signedIn = input(true);
  /** Only a customer books; others see why not. */
  readonly canBook = input(true);
  readonly busy = input(false);
  readonly message = input<string | null>(null);
  readonly done = input(false);
  readonly booked = output<string | undefined>();
  readonly signInRequested = output<void>();

  protected readonly text = HOTEL_DETAILS_TEXT;
  protected readonly bookingsLink = buildRouteCommands(AppRoute.Profile);
}
