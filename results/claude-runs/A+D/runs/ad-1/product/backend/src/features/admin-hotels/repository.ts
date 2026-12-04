// Queries of the admin's hotels and rooms: the records, their photos in order, the receptionists of
// a hotel and the bookings not yet over that keep a record from deletion. Never opens a transaction.
import { sql, type Insertable, type Selectable, type Updateable } from 'kysely';
import { HOLDING_STATUSES } from '../../core/booking.ts';
import type { Executor } from '../../core/db.ts';
import type { Database, HotelsTable, RoomsTable } from '../../core/db-schema.ts';
import { Role, UserStatus } from '../../core/security.ts';

export type AdminHotelRow = Selectable<HotelsTable>;
export type AdminRoomRow = Selectable<RoomsTable>;

export async function listHotelRows(db: Executor): Promise<AdminHotelRow[]> {
  return db
    .selectFrom('hotels')
    .selectAll()
    .where('deleted_at', 'is', null)
    .orderBy('name')
    .orderBy('id')
    .execute();
}

export async function findHotelRow(db: Executor, id: string): Promise<AdminHotelRow | undefined> {
  return db
    .selectFrom('hotels')
    .selectAll()
    .where('id', '=', id)
    .where('deleted_at', 'is', null)
    .executeTakeFirst();
}

export async function insertHotel(db: Executor, hotel: Insertable<HotelsTable>): Promise<string> {
  const row = await db.insertInto('hotels').values(hotel).returning('id').executeTakeFirstOrThrow();
  return row.id;
}

export async function updateHotel(
  db: Executor,
  id: string,
  changes: Updateable<HotelsTable>
): Promise<void> {
  await db.updateTable('hotels').set(changes).where('id', '=', id).execute();
}

/** The photos of a record replaced by the list, in its order (DEF-FORM-03). */
export async function replaceHotelPhotos(
  db: Executor,
  hotelId: string,
  keys: readonly string[]
): Promise<void> {
  await db.deleteFrom('hotel_photos').where('hotel_id', '=', hotelId).execute();
  if (keys.length === 0) return;
  await db
    .insertInto('hotel_photos')
    .values(keys.map((key, position) => ({ hotel_id: hotelId, position, file_key: key })))
    .execute();
}

export async function replaceRoomPhotos(
  db: Executor,
  roomId: string,
  keys: readonly string[]
): Promise<void> {
  await db.deleteFrom('room_photos').where('room_id', '=', roomId).execute();
  if (keys.length === 0) return;
  await db
    .insertInto('room_photos')
    .values(keys.map((key, position) => ({ room_id: roomId, position, file_key: key })))
    .execute();
}

/** The photo tables: `hotel_photos`, `room_photos`. */
export type PhotoTable = Extract<keyof Database, `${string}_photos`>;

/** Photo keys of hotels or rooms, by record, in order. */
export async function listPhotoKeys(
  db: Executor,
  owner: { table: PhotoTable; ids: readonly string[] }
): Promise<Map<string, string[]>> {
  const photos = new Map<string, string[]>();
  if (owner.ids.length === 0) return photos;
  const column = owner.table.replace('_photos', '_id');
  const rows = await db
    .selectFrom(owner.table)
    .select([sql<string>`${sql.ref(column)}`.as('owner_id'), 'file_key'])
    .where(sql.ref(column), 'in', owner.ids)
    .orderBy('position')
    .execute();
  for (const row of rows)
    photos.set(row.owner_id, [...(photos.get(row.owner_id) ?? []), row.file_key]);
  return photos;
}

/** The receptionists assigned to hotels, by hotel. */
export async function listAssignments(
  db: Executor,
  hotelIds: readonly string[]
): Promise<Map<string, string[]>> {
  const assigned = new Map<string, string[]>();
  if (hotelIds.length === 0) return assigned;
  const rows = await db
    .selectFrom('receptionist_hotels')
    .select(['hotel_id', 'user_id'])
    .where('hotel_id', 'in', hotelIds)
    .orderBy('user_id')
    .execute();
  for (const row of rows)
    assigned.set(row.hotel_id, [...(assigned.get(row.hotel_id) ?? []), row.user_id]);
  return assigned;
}

/** The ids of the list that are active receptionists, with the hotels each works at. */
export async function listActiveReceptionists(
  db: Executor,
  userIds: readonly string[]
): Promise<{ id: string; hotelIds: string[] }[]> {
  if (userIds.length === 0) return [];
  const rows = await db
    .selectFrom('users')
    .leftJoin('receptionist_hotels', 'receptionist_hotels.user_id', 'users.id')
    .select(['users.id', 'receptionist_hotels.hotel_id'])
    .where('users.id', 'in', userIds)
    .where('users.role', '=', Role.Receptionist)
    .where('users.status', '=', UserStatus.Active)
    .execute();
  const found = new Map<string, string[]>();
  for (const row of rows)
    found.set(row.id, [...(found.get(row.id) ?? []), ...(row.hotel_id ? [row.hotel_id] : [])]);
  return [...found].map(([id, hotelIds]) => ({ id, hotelIds }));
}

/** The hotel's receptionists become exactly the list (BKG-STAFF-001: a hotel may have none). */
export async function replaceAssignments(
  db: Executor,
  hotelId: string,
  userIds: readonly string[]
): Promise<void> {
  await db.deleteFrom('receptionist_hotels').where('hotel_id', '=', hotelId).execute();
  if (userIds.length === 0) return;
  await db
    .insertInto('receptionist_hotels')
    .values(userIds.map(userId => ({ hotel_id: hotelId, user_id: userId })))
    .execute();
}

export async function countRooms(
  db: Executor,
  hotelIds: readonly string[]
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (hotelIds.length === 0) return counts;
  const rows = await db
    .selectFrom('rooms')
    .select(['hotel_id', eb => eb.fn.countAll<string>().as('count')])
    .where('hotel_id', 'in', hotelIds)
    .where('deleted_at', 'is', null)
    .groupBy('hotel_id')
    .execute();
  for (const row of rows) counts.set(row.hotel_id, Number(row.count));
  return counts;
}

export async function listRoomRows(db: Executor, hotelId: string): Promise<AdminRoomRow[]> {
  return db
    .selectFrom('rooms')
    .selectAll()
    .where('hotel_id', '=', hotelId)
    .where('deleted_at', 'is', null)
    .orderBy('name')
    .orderBy('id')
    .execute();
}

export async function findRoomRow(db: Executor, id: string): Promise<AdminRoomRow | undefined> {
  return db
    .selectFrom('rooms')
    .innerJoin('hotels', 'hotels.id', 'rooms.hotel_id')
    .selectAll('rooms')
    .where('rooms.id', '=', id)
    .where('rooms.deleted_at', 'is', null)
    .where('hotels.deleted_at', 'is', null)
    .executeTakeFirst();
}

export async function insertRoom(db: Executor, room: Insertable<RoomsTable>): Promise<string> {
  const row = await db.insertInto('rooms').values(room).returning('id').executeTakeFirstOrThrow();
  return row.id;
}

/** Changes a room; the row lock makes a booking's capacity check wait for it (BKG-INV-002). */
export async function updateRoom(
  db: Executor,
  id: string,
  changes: Updateable<RoomsTable>
): Promise<void> {
  await db.updateTable('rooms').set(changes).where('id', '=', id).execute();
}

/** Whether a booking not yet over holds the hotel or the room (BKG-RES-003). */
export async function hasBookingsNotOver(
  db: Executor,
  target: { hotelId?: string; roomId?: string; now: Date }
): Promise<boolean> {
  const row = await db
    .selectFrom('bookings')
    .innerJoin('hotels', 'hotels.id', 'bookings.hotel_id')
    .select(sql`1`.as('one'))
    .where('bookings.status', 'in', HOLDING_STATUSES)
    .where(
      'bookings.check_out',
      '>',
      sql<string>`(${target.now}::timestamptz AT TIME ZONE hotels.time_zone)::date`
    )
    .$if(Boolean(target.hotelId), query =>
      query.where('bookings.hotel_id', '=', target.hotelId ?? '')
    )
    .$if(Boolean(target.roomId), query => query.where('bookings.room_id', '=', target.roomId ?? ''))
    .limit(1)
    .executeTakeFirst();
  return Boolean(row);
}

/** Hides a hotel and its rooms: bookings already over keep their names (BKG-RES-003, D-23). */
export async function deleteHotelRow(db: Executor, id: string, now: Date): Promise<void> {
  await db.updateTable('rooms').set({ deleted_at: now }).where('hotel_id', '=', id).execute();
  await db.updateTable('hotels').set({ deleted_at: now }).where('id', '=', id).execute();
  await db.deleteFrom('receptionist_hotels').where('hotel_id', '=', id).execute();
}

export async function deleteRoomRow(db: Executor, id: string, now: Date): Promise<void> {
  await db.updateTable('rooms').set({ deleted_at: now }).where('id', '=', id).execute();
}
