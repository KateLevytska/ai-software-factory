import type { Booking } from '@shared/api/generated/api-models';
import { formatGuests } from '@shared/utils/format-guests.util';
import { formatPrice } from '@shared/utils/format-price.util';
import { summarizeBooking } from '@shared/utils/summarize-booking.util';
import type { MyBookingCardViewModel } from '../models/my-bookings.model';

/** One booking of the API as its card says it (FE-DATA-03): the state in words, counts in words, the price by the shared formatter. */
export function toMyBookingCard(booking: Booking, locale: string): MyBookingCardViewModel {
  return {
    id: booking.id,
    hotelId: booking.hotel.deleted ? null : booking.hotel.id,
    ...summarizeBooking(booking, locale),
    place: `${booking.hotel.city}, ${booking.hotel.country}`,
    photo: booking.hotel.photo ?? null,
    guests: formatGuests(booking.guests, locale),
    price: formatPrice(booking.price.amount, booking.price.currency, locale),
    canChange: booking.canChange,
    canCancel: booking.canCancel,
    canReview: booking.canReview,
    hasReview: booking.hasReview,
  };
}
