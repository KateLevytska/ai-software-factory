// What the tests of the deletion of hotels and rooms send and read: the two DELETE calls, and a hotel
// with a room and a booking of it in a given state (BKG-RES-003).
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import { StoredBookingStatus } from '../../src/core/db-schema.ts';
import { PHONE, createCustomer } from './bookings.ts';
import { buildStay, insertBooking, insertHotel, insertRoom, openTestDb } from './db.ts';
import { TODAY } from './app.ts';
import { addDays } from './stays.ts';

type Headers = { authorization: string };

export const deleteHotel = (
  app: FastifyInstance,
  headers: Headers | undefined,
  hotelId: string
): Promise<LightMyRequestResponse> =>
  app.inject({
    method: 'DELETE',
    url: `/admin/hotels/${hotelId}`,
    ...(headers ? { headers } : {}),
  });

export const deleteRoom = (
  app: FastifyInstance,
  headers: Headers | undefined,
  roomId: string
): Promise<LightMyRequestResponse> =>
  app.inject({ method: 'DELETE', url: `/admin/rooms/${roomId}`, ...(headers ? { headers } : {}) });

/** The days, counted from the test's today, a stay starts and ends on. */
export interface StayDays {
  readonly from: number;
  readonly to: number;
}

/** A stay that has not begun, one that is going on, and one that is over. */
export const COMING: StayDays = { from: 5, to: 8 };
export const GOING_ON: StayDays = { from: -1, to: 2 };
export const OVER: StayDays = { from: -8, to: -5 };

/** A hotel with a room, and a booking of the room in the state and stay given: none when `status` is omitted. */
export async function insertBookedRoom(
  app: FastifyInstance,
  booking?: { status: StoredBookingStatus; days: StayDays }
) {
  const db = openTestDb();
  const hotel = await insertHotel(db);
  const room = await insertRoom(db, hotel.id);
  const customer = await createCustomer(app, { phone: PHONE });
  const owner = await db
    .selectFrom('users')
    .selectAll()
    .where('id', '=', customer.id)
    .executeTakeFirstOrThrow();
  const stored = booking
    ? await insertBooking(
        db,
        { room, customer: owner },
        {
          stay: buildStay(addDays(TODAY, booking.days.from), addDays(TODAY, booking.days.to)),
          status: booking.status,
          ...(booking.status === StoredBookingStatus.Rejected
            ? { rejection_reason: 'No room that night.' }
            : {}),
        }
      )
    : undefined;
  return { hotel, room, customer, owner, booking: stored };
}
