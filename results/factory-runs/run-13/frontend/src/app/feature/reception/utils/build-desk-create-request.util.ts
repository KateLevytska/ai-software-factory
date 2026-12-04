import { GuestKind, type DeskBookingCreate } from '@shared/api/generated/api-models';
import type { NewBookingFormModel } from '../models/new-booking.model';

/**
 * The request of a new booking (UC-18): the room, the stay and the guests, and exactly one of the
 * customer's e-mail and the visitor's name and phone (BKG-DESK-001), each trimmed. Without a stay or
 * a room there is nothing to send.
 */
export function buildDeskCreateRequest(model: NewBookingFormModel): DeskBookingCreate | null {
  if (model.stay === null || model.roomId === null) return null;
  const booking = {
    roomId: model.roomId,
    checkIn: model.stay.checkIn,
    checkOut: model.stay.checkOut,
    guests: model.guests,
  };
  return model.kind === GuestKind.Customer
    ? { ...booking, email: model.email.trim() }
    : {
        ...booking,
        visitor: {
          firstName: model.firstName.trim(),
          lastName: model.lastName.trim(),
          phone: model.phone.trim(),
        },
      };
}
