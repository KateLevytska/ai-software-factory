import type { BookingChange } from '@shared/api/generated/api-models';
import type { StayRange } from '@shared/models/stay-range.model';

/** The body of `PUT /bookings/{id}`: the room, the dates and the guests the form holds (UC-9). */
export function buildChangeRequest(roomId: string, stay: StayRange, guests: number): BookingChange {
  return { roomId, checkIn: stay.checkIn, checkOut: stay.checkOut, guests };
}
