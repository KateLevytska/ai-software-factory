import { BookingStatus } from '../api/generated/api-models';
import { BOOKING_STATE_BADGES, BOOKING_STATE_WORDS } from '../models/booking-words.constants';
import type { BookingSummaryViewModel } from '../models/booking-summary.model';
import { formatNights } from './format-nights.util';
import { formatStayRange } from './format-stay-range.util';

/** The part of a booking this summary reads: the customer's and the front desk's bookings both have it. */
interface SummarizedBooking {
  readonly status: BookingStatus;
  readonly checkIn: string;
  readonly checkOut: string;
  readonly nights: number;
  readonly hotel: { readonly name: string };
}

/** The hotel, the state in words and as a badge, the dates and the nights in words of a booking (BKG-LC-001, BKG-INV-004: the dates are the hotel's own). */
export function summarizeBooking(
  booking: SummarizedBooking,
  locale: string
): BookingSummaryViewModel {
  return {
    hotelName: booking.hotel.name,
    stateText: BOOKING_STATE_WORDS[booking.status],
    badge: BOOKING_STATE_BADGES[booking.status],
    dates: formatStayRange(booking.checkIn, booking.checkOut, locale),
    nights: formatNights(booking.nights, locale),
  };
}
