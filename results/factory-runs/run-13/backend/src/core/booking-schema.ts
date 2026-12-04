// What every read of a booking shows, the same in the customer's bookings and on the front desk: its
// hotel, room, stay, party, state, price and reason, as the contract's BookingHotel, BookingRoom and
// the fields the Booking and the DeskBooking share.
import { Type, type Static, type TObject } from '@sinclair/typebox';
import type { StoredBookingRow } from './booking-rows.ts';
import { BookingStatus } from './booking-state.ts';
import { formatClockTime } from './clock-time.ts';
import { buildMoney, Money } from './money.ts';
import { Photo } from './photo-schema.ts';
import { RoomCategory } from './room-category.ts';
import { IdText } from './ids.ts';
import { countNights, StayDateField } from './stay.ts';

/** The largest number an `integer` column holds: the party of a request never reaches the database above it (BE-ERR-02). */
const MAX_INTEGER = 2_147_483_647;

/**
 * The contract's BookingChange: the room, the stay and the party. The party is bounded by the integer
 * column only: the room's capacity answers a party above it with its own 422 that names the capacity
 * (BKG-INV-002).
 */
export const BookingChange = Type.Object(
  {
    roomId: IdText,
    checkIn: StayDateField,
    checkOut: StayDateField,
    guests: Type.Integer({ minimum: 0, maximum: MAX_INTEGER }),
  },
  { additionalProperties: false }
);
export type BookingChange = Static<typeof BookingChange>;

const BookingHotel = Type.Object({
  id: Type.String(),
  name: Type.String(),
  city: Type.String(),
  country: Type.String(),
  photo: Type.Optional(Photo),
  timeZone: Type.String(),
  checkInTime: Type.String({ description: 'HH:MM' }),
  deleted: Type.Boolean({ description: 'The hotel has no page any more' }),
});

const BookingRoom = Type.Object({
  id: Type.String(),
  name: Type.String(),
  category: Type.Enum(RoomCategory),
});

/** The fields of a booking that its owner and the front desk both read; spread into both schemas. */
export const BookingFields = {
  id: Type.String(),
  hotel: BookingHotel,
  room: BookingRoom,
  checkIn: Type.String({ format: 'date' }),
  checkOut: Type.String({ format: 'date' }),
  nights: Type.Integer(),
  guests: Type.Integer(),
  status: BookingStatus,
  price: Money,
  createdAt: Type.String({ format: 'date-time' }),
  rejectionReason: Type.Union([Type.String(), Type.Null()]),
};

/**
 * The values of `BookingFields` of a stored row; `status` is the one the clock gives it and `photo` the
 * hotel's cover, when it has one.
 */
export function describeBookingFields(
  row: StoredBookingRow,
  shown: { status: BookingStatus; photo: Photo | undefined }
): Static<TObject<typeof BookingFields>> {
  return {
    id: row.id,
    hotel: {
      id: row.hotel_id,
      name: row.hotel_name,
      city: row.hotel_city,
      country: row.hotel_country,
      ...(shown.photo ? { photo: shown.photo } : {}),
      timeZone: row.time_zone,
      checkInTime: formatClockTime(row.check_in_time),
      deleted: row.hotel_deleted_at !== null,
    },
    room: { id: row.room_id, name: row.room_name, category: row.room_category as RoomCategory },
    checkIn: row.check_in,
    checkOut: row.check_out,
    nights: countNights(row.check_in, row.check_out),
    guests: row.guests,
    status: shown.status,
    price: buildMoney(row.price),
    createdAt: row.created_at.toISOString(),
    rejectionReason: row.rejection_reason,
  };
}
