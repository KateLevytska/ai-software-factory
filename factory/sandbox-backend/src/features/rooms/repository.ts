// Queries on rooms. Availability is decided by the same overlap rule as the
// exclusion constraint of bookings (BKG-INV-001): half-open stays, cancelled
// bookings do not block. Never starts a transaction (BE-DATA-03).
import type { Selectable } from 'kysely';
import type { Executor } from '../../core/db.ts';
import { BookingStatus, type RoomsTable } from '../../core/db-schema.ts';

export type RoomRow = Selectable<RoomsTable>;

export function findFree(
  db: Executor,
  stay: { checkIn: string; checkOut: string },
  guests: number
): Promise<RoomRow[]> {
  return db
    .selectFrom('rooms')
    .selectAll('rooms')
    .where('rooms.capacity', '>=', guests) // BKG-INV-002
    .where(eb =>
      eb.not(
        eb.exists(
          eb
            .selectFrom('bookings')
            .select('bookings.id')
            .whereRef('bookings.room_id', '=', 'rooms.id')
            .where('bookings.status', '<>', BookingStatus.Cancelled)
            .where('bookings.check_in', '<', stay.checkOut)
            .where('bookings.check_out', '>', stay.checkIn)
        )
      )
    )
    .orderBy('rooms.price_per_night')
    .orderBy('rooms.id')
    .execute();
}

export function findById(db: Executor, id: string): Promise<RoomRow | undefined> {
  return db.selectFrom('rooms').selectAll().where('id', '=', id).executeTakeFirst();
}

export function insertRoom(
  db: Executor,
  row: { room_type: string; capacity: number; price_per_night: string }
): Promise<RoomRow> {
  return db.insertInto('rooms').values(row).returningAll().executeTakeFirstOrThrow();
}

/** Rooms named as test data (QA-DATA-07): the QA helpers name theirs "QA …". */
export function listMarkedRoomIds(db: Executor, prefix: string): Promise<{ id: string }[]> {
  return db.selectFrom('rooms').select('id').where('room_type', 'like', `${prefix}%`).execute();
}

/** Deletes the bookings of the rooms, then the rooms, for good; answers how many of each went. */
export async function deleteRooms(
  db: Executor,
  roomIds: readonly string[]
): Promise<{ rooms: number; bookings: number }> {
  if (!roomIds.length) return { rooms: 0, bookings: 0 };
  const bookings = await db
    .deleteFrom('bookings')
    .where('room_id', 'in', roomIds)
    .executeTakeFirst();
  const rooms = await db.deleteFrom('rooms').where('id', 'in', roomIds).executeTakeFirst();
  return { rooms: Number(rooms.numDeletedRows), bookings: Number(bookings.numDeletedRows) };
}
