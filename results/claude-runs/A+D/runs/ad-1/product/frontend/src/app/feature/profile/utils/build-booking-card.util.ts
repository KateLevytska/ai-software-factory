import { Booking } from '@shared/api/generated/api-models';
import { GUEST_FORMS, NIGHT_FORMS } from '@shared/models/stay-texts.constants';
import { choosePlural } from '@shared/utils/choose-plural.util';
import { formatPrice } from '@shared/utils/format-price.util';
import { formatStay } from '@shared/utils/format-stay.util';

/** A booking as its card shows it: where, when, for how many, the price and what may be done. */
export interface BookingCardView {
  readonly booking: Booking;
  readonly place: string;
  readonly dates: string;
  readonly party: string;
  readonly price: string;
}

export function buildBookingCard(booking: Booking): BookingCardView {
  return {
    booking,
    place: `${booking.hotelName} · ${booking.city}`,
    dates: `${formatStay(booking.checkIn, booking.checkOut)} · ${choosePlural(booking.nights, NIGHT_FORMS)}`,
    party: `${booking.roomName} · ${choosePlural(booking.guests, GUEST_FORMS)}`,
    price: formatPrice(booking.totalPrice, booking.currency),
  };
}
