import { Component, input } from '@angular/core';
import { environment } from '@env/environment';
import type { Photo } from '@shared/api/generated/api-models';
import { HotelGlance } from '@shared/ui/hotel-glance/hotel-glance';
import { Link } from '@shared/ui/link/link';
import { PhotoPlace } from '@shared/ui/photo/photo';
import { BOOKING_DETAILS_TEXT } from './booking-details.constants';

/**
 * The content of a booking's details dialog (`ht-booking-details`): the hotel's photo, name (slot
 * `title`) and place, the room, the state (slot `state`), the reason of a rejection (slot `reason`,
 * an `ht-alert`), the stay (slot `summary`, an `ht-stay-summary`), when the booking was made and the
 * hotel's time zone the dates are in, and the link to the hotel's page — left out for a hotel that
 * has none any more.
 */
@Component({
  selector: 'ht-booking-details',
  imports: [HotelGlance, Link, PhotoPlace],
  templateUrl: './booking-details.html',
  host: { class: 'contents' },
})
export class BookingDetails {
  readonly photo = input<Photo | null>(null);
  readonly photoAlt = input('');
  readonly origin = input<string>(environment.apiBaseUrl);
  /** When the booking was made, as the hotel's time says it. */
  readonly createdAt = input.required<string>();
  /** The hotel's time zone in words. */
  readonly timeZone = input.required<string>();
  /** The route of the hotel's page; none when the hotel has no page. */
  readonly hotelLink = input<readonly string[] | null>(null);

  protected readonly text = BOOKING_DETAILS_TEXT;
}
