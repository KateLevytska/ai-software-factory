import type { Booking, DeskBooking } from '@shared/api/generated/api-models';
import type { BookingChangeStart } from '@shared/models/booking-change.model';
import { CHANGE_FORM_TEXT } from '@shared/models/change-form.constants';
import { formatStayRange } from '@shared/utils/format-stay-range.util';

/**
 * The booking as a change form opens it (FE-DATA-03, BKG-LC-002): each step holds the booking's own
 * value. The customer's booking and the desk's have the same hotel, room and stay; whether it may be
 * changed is the API's word on each (`canChange`, or `CHANGE` among the desk's actions).
 */
export function toChangeStart(
  booking: Booking | DeskBooking,
  canChange: boolean,
  locale: string
): BookingChangeStart {
  return {
    city: booking.hotel.city,
    stayForm: {
      stay: { checkIn: booking.checkIn, checkOut: booking.checkOut },
      guests: booking.guests,
    },
    hotel: { id: booking.hotel.id, name: booking.hotel.name },
    room: { id: booking.room.id, name: booking.room.name },
    timeZone: booking.hotel.timeZone,
    lead: CHANGE_FORM_TEXT.lead(
      booking.hotel.name,
      formatStayRange(booking.checkIn, booking.checkOut, locale)
    ),
    canChange,
  };
}
