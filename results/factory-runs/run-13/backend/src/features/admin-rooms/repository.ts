import type { Selectable } from 'kysely';
import type { Executor } from '../../core/db.ts';
import type { Database } from '../../core/db-schema.ts';
import type { PageWindow } from '../../core/page.ts';
import { countRooms } from '../../core/room-rows.ts';

/** The values of a room's form that are stored in its own row; the price is a decimal string (BE-DATA-06). */
export interface RoomFields {
  readonly name: string;
  readonly category: string;
  readonly roomsCount: number;
  readonly capacity: number;
  readonly area: number;
  readonly features: string[];
  readonly description: string;
  readonly pricePerNight: string;
}

export type RoomRow = Selectable<Database['rooms']>;

const toColumns = (room: RoomFields) => ({
  name: room.name,
  category: room.category,
  rooms_count: room.roomsCount,
  capacity: room.capacity,
  area: room.area,
  features: room.features,
  description: room.description,
  price_per_night: room.pricePerNight,
});

export async function insertRoomRow(
  db: Executor,
  hotelId: string,
  room: RoomFields
): Promise<string> {
  const row = await db
    .insertInto('rooms')
    .values({ hotel_id: hotelId, ...toColumns(room) })
    .returning('id')
    .executeTakeFirstOrThrow();
  return row.id;
}

/**
 * The room's row, locked until the transaction ends: a change of its capacity or price waits for the
 * bookings that hold it `FOR SHARE` and a booking waits for the change (BKG-INV-002), and a deletion
 * of it is seen (BKG-RES-003). `false` for a room that is not there or deleted.
 */
export async function lockRoomRow(db: Executor, roomId: string): Promise<boolean> {
  const row = await db
    .selectFrom('rooms')
    .select('id')
    .where('id', '=', roomId)
    .where('deleted_at', 'is', null)
    .forUpdate()
    .executeTakeFirst();
  return row !== undefined;
}

export async function updateRoomRow(db: Executor, roomId: string, room: RoomFields): Promise<void> {
  await db.updateTable('rooms').set(toColumns(room)).where('id', '=', roomId).execute();
}

export function findRoomRow(db: Executor, roomId: string): Promise<RoomRow | undefined> {
  return db
    .selectFrom('rooms')
    .selectAll()
    .where('id', '=', roomId)
    .where('deleted_at', 'is', null)
    .executeTakeFirst();
}

/** A page of the hotel's rooms that are not deleted, by name, then by id. */
export function listRoomRows(
  db: Executor,
  hotelId: string,
  window: PageWindow
): Promise<RoomRow[]> {
  return db
    .selectFrom('rooms')
    .selectAll()
    .where('hotel_id', '=', hotelId)
    .where('deleted_at', 'is', null)
    .orderBy('name')
    .orderBy('id')
    .limit(window.limit)
    .offset(window.offset)
    .execute();
}

export const countRoomRows = (db: Executor, hotelId: string): Promise<number> =>
  countRooms(db, eb => eb.and([eb('hotel_id', '=', hotelId), eb('deleted_at', 'is', null)]));

/** The ids of these rooms' photos, each room's in their order. */

/** Marks the room deleted at the instant; nothing brings it back (data-model.md, Deletion). */
export async function markRoomDeleted(db: Executor, roomId: string, at: Date): Promise<void> {
  await db.updateTable('rooms').set({ deleted_at: at }).where('id', '=', roomId).execute();
}
