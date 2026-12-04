// A front desk booking as the API answers it, for the reception specs (FE-TEST-06).
import { BookingStatus, DeskBooking, GuestKind } from '@shared/api/generated/api-models';

export const DESK_BOOKING: DeskBooking = {
  id: 'booking-1',
  hotelId: 'hotel-1',
  hotelName: 'Опера',
  roomId: 'room-1',
  roomName: 'Стандарт 101',
  roomCategory: 'Стандарт',
  checkIn: '2027-03-10',
  checkOut: '2027-03-13',
  nights: 3,
  guests: 2,
  status: BookingStatus.Requested,
  reason: null,
  guest: {
    kind: GuestKind.Visitor,
    firstName: 'Іван',
    lastName: 'Петренко',
    phone: '+380671234567',
  },
  createdAt: '2027-03-01T10:00:00Z',
  canChange: true,
};

/** The booking in another state, other fields as given. */
export function buildDeskBooking(changes: Partial<DeskBooking>): DeskBooking {
  return { ...DESK_BOOKING, ...changes };
}
