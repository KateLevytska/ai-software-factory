import type { NewBookingRoomParams } from '../models/new-booking.model';

/** Whether two searches of the free rooms ask the same thing, so a keystroke in another field does not ask again. */
export function isSameRoomParams(
  first: NewBookingRoomParams | undefined,
  second: NewBookingRoomParams | undefined
): boolean {
  if (first === undefined || second === undefined) return first === second;
  return (
    first.hotelId === second.hotelId &&
    first.guests === second.guests &&
    first.stay.checkIn === second.stay.checkIn &&
    first.stay.checkOut === second.stay.checkOut
  );
}
