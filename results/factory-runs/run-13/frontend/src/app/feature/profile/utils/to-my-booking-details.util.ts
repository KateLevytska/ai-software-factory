import type { Booking } from '@shared/api/generated/api-models';
import { AppRoute } from '@core/routing/app-route.enum';
import { formatGuests } from '@shared/utils/format-guests.util';
import { formatNights } from '@shared/utils/format-nights.util';
import { formatPrice } from '@shared/utils/format-price.util';
import type { MyBookingDetailsViewModel } from '../models/my-bookings.model';
import { describeTimeZone } from './describe-time-zone.util';
import { formatHotelMoment } from './format-hotel-moment.util';
import { formatStayDay } from './format-stay-day.util';
import { toMyBookingCard } from './to-my-booking-card.util';

/**
 * One booking of the API as its details say it: the card's words, the room, when it was made in the
 * hotel's time zone (BKG-INV-004), the reason of a rejection, the stay with its price per night and
 * the link to the hotel's page — none for a hotel deleted since.
 */
export function toMyBookingDetails(booking: Booking, locale: string): MyBookingDetailsViewModel {
  const { hotel, price } = booking;
  const nights = Math.max(1, booking.nights);
  return {
    ...toMyBookingCard(booking, locale),
    room: booking.room.name,
    createdAt: formatHotelMoment(booking.createdAt, hotel.timeZone, locale),
    timeZone: describeTimeZone(hotel.timeZone, new Date(booking.createdAt), locale),
    rejectionReason: booking.rejectionReason,
    hotelLink: hotel.deleted ? null : ['/', AppRoute.Hotels, hotel.id],
    stay: {
      checkIn: formatStayDay(booking.checkIn, locale),
      checkInTime: hotel.checkInTime,
      checkOut: formatStayDay(booking.checkOut, locale),
      guests: formatGuests(booking.guests, locale),
      nights: formatNights(booking.nights, locale),
      pricePerNight: formatPrice(price.amount / nights, price.currency, locale),
      priceForStay: formatPrice(price.amount, price.currency, locale),
    },
  };
}
