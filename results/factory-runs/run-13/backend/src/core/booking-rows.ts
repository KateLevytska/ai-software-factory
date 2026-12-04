// The write of a booking's row, as every feature that makes one writes it (BKG-INV-001: the
// exclusion constraint `ex_bookings_room_stay` refuses an overlap, translated by `runTransaction`).
import { sql, type Insertable, type RawBuilder } from 'kysely';
import type { Database, StoredBookingStatus } from './db-schema.ts';

import type { Executor } from './db.ts';

/** The answer for a booking that is not there, is not the caller's or is no id. */
export const NO_SUCH_BOOKING = 'There is no such booking.';

export type NewBooking = Insertable<Database['bookings']>;

export async function insertBooking(db: Executor, booking: NewBooking): Promise<string> {
  const row = await db
    .insertInto('bookings')
    .values(booking)
    .returning('id')
    .executeTakeFirstOrThrow();
  return row.id;
}

/** What a change of a booking writes: its room, stay, party and prices, and the state the owner's change gives it. */
export interface BookingChanges {
  readonly room_id?: string;
  readonly stay?: string;
  readonly guests?: number;
  readonly status?: StoredBookingStatus;
  readonly price_per_night?: string;
  readonly price?: string;
}

/** The booking's own row is updated, so the exclusion constraint never compares it with itself (BKG-LC-002). */
export async function updateBookingRow(
  db: Executor,
  bookingId: string,
  changes: BookingChanges
): Promise<void> {
  await db.updateTable('bookings').set(changes).where('id', '=', bookingId).execute();
}

/** A booking with its room and hotel, as every read of a booking shows it; the stay is two dates. */
export interface StoredBookingRow {
  readonly id: string;
  readonly status: StoredBookingStatus;
  readonly check_in: string;
  readonly check_out: string;
  readonly guests: number;
  readonly price: string;
  readonly created_at: Date;
  readonly rejection_reason: string | null;
  readonly room_id: string;
  readonly room_name: string;
  readonly room_category: string;
  readonly hotel_id: string;
  readonly hotel_name: string;
  readonly hotel_city: string;
  readonly hotel_country: string;
  readonly time_zone: string;
  readonly check_in_time: string;
  readonly hotel_deleted_at: Date | null;
}

/** The bookings with their room and hotel, as `StoredBookingRow` reads them. A deleted room or hotel is still joined: the booking keeps its name. */
const joinBookingRows = (db: Executor) => {
  return db
    .selectFrom('bookings')
    .innerJoin('rooms', 'rooms.id', 'bookings.room_id')
    .innerJoin('hotels', 'hotels.id', 'rooms.hotel_id')
    .select([
      'bookings.id',
      'bookings.status',
      sql<string>`lower(bookings.stay)::text`.as('check_in'),
      sql<string>`upper(bookings.stay)::text`.as('check_out'),
      'bookings.guests',
      'bookings.price',
      'bookings.created_at',
      'bookings.rejection_reason',
      'rooms.id as room_id',
      'rooms.name as room_name',
      'rooms.category as room_category',
      'hotels.id as hotel_id',
      'hotels.name as hotel_name',
      'hotels.city as hotel_city',
      'hotels.country as hotel_country',
      'hotels.time_zone',
      'hotels.check_in_time',
      'hotels.deleted_at as hotel_deleted_at',
    ]);
};

export const selectBookingRows = (db: Executor): ReturnType<typeof joinBookingRows> =>
  joinBookingRows(db);

/** The hotel's local date and time at the instant, in the zone of the joined hotel (BKG-INV-004). */
export const buildHotelNow = (now: Date): RawBuilder<Date> =>
  sql<Date>`(${now.toISOString()}::timestamptz AT TIME ZONE hotels.time_zone)`;

/** Whether the booking's stay is over: its check-out day is today or past in the hotel's zone (BKG-LC-001). */
export const buildStayIsOver = (now: Date): RawBuilder<boolean> =>
  sql<boolean>`(upper(bookings.stay) <= ${buildHotelNow(now)}::date)`;
