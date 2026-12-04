import { GuestKind, type DeskBooking } from '@shared/api/generated/api-models';
import { formatFullName } from '@shared/utils/format-full-name.util';
import { formatGuests } from '@shared/utils/format-guests.util';
import type { DeskCardViewModel } from '../models/desk.model';
import { GUEST_KIND_TEXT } from '../models/reception.constants';
import { summarizeBooking } from '@shared/utils/summarize-booking.util';

/** One booking of the API as its card says it (FE-DATA-03): counts in words, the state as a badge, the phone only when there is one. */
export function toDeskCard(booking: DeskBooking, locale: string): DeskCardViewModel {
  return {
    id: booking.id,
    hotelId: booking.hotel.id,
    ...summarizeBooking(booking, locale),
    room: booking.room.name,
    guests: formatGuests(booking.guests, locale),
    guestKind: GUEST_KIND_TEXT[booking.guest.kind],
    guestName: formatFullName(booking.guest),
    phone: booking.guest.phone,
    guestNotified: booking.guest.kind === GuestKind.Customer,
    actions: booking.actions,
  };
}
