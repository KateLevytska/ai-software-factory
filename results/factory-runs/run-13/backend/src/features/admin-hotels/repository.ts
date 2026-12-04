import { sql, type ExpressionBuilder } from 'kysely';
import type { Executor } from '../../core/db.ts';
import { UserStatus, type Database } from '../../core/db-schema.ts';
import { insertHotelAssignmentRows, selectLiveAssignments } from '../../core/hotel-assignments.ts';
import { buildContainsPattern, type PageWindow } from '../../core/page.ts';
import { Role } from '../../core/security.ts';
import { FULL_NAME_SQL } from '../../core/user-name-sql.ts';

/** The values of a hotel's form that are stored in its own row. */
export interface HotelFields {
  readonly name: string;
  readonly city: string;
  readonly country: string;
  readonly stars: number;
  readonly description: string;
  readonly amenities: string[];
  readonly timeZone: string;
  readonly checkInTime: string;
  readonly mapLink: string;
  readonly latitude: number;
  readonly longitude: number;
}

const toColumns = (hotel: HotelFields) => ({
  name: hotel.name,
  city: hotel.city,
  country: hotel.country,
  stars: hotel.stars,
  description: hotel.description,
  amenities: hotel.amenities,
  time_zone: hotel.timeZone,
  check_in_time: hotel.checkInTime,
  map_link: hotel.mapLink,
  latitude: hotel.latitude,
  longitude: hotel.longitude,
});

export async function insertHotel(db: Executor, hotel: HotelFields): Promise<string> {
  const row = await db
    .insertInto('hotels')
    .values(toColumns(hotel))
    .returning('id')
    .executeTakeFirstOrThrow();
  return row.id;
}

export async function updateHotel(
  db: Executor,
  hotelId: string,
  hotel: HotelFields
): Promise<void> {
  await db.updateTable('hotels').set(toColumns(hotel)).where('id', '=', hotelId).execute();
}

/** The hotels that are not deleted and match the search (a part of the name or the city). */
const buildHotelFilter =
  (search: string | undefined) => (eb: ExpressionBuilder<Database, 'hotels'>) => {
    const notDeleted = eb('hotels.deleted_at', 'is', null);
    if (!search) return notDeleted;
    const pattern = buildContainsPattern(search);
    return eb.and([
      notDeleted,
      eb.or([eb('hotels.name', 'ilike', pattern), eb('hotels.city', 'ilike', pattern)]),
    ]);
  };

export interface HotelListRow {
  readonly id: string;
  readonly name: string;
  readonly city: string;
  readonly country: string;
  readonly stars: number;
  readonly rooms_count: number;
  readonly cover_photo_id: string | null;
}

/** A page of hotels by name, then by id: the rooms that are not deleted and the first photo come with each. */
export function listHotelRows(
  db: Executor,
  search: string | undefined,
  window: PageWindow
): Promise<HotelListRow[]> {
  return db
    .selectFrom('hotels')
    .select([
      'hotels.id',
      'hotels.name',
      'hotels.city',
      'hotels.country',
      'hotels.stars',
      sql<number>`(SELECT count(*)::int FROM rooms WHERE rooms.hotel_id = hotels.id AND rooms.deleted_at IS NULL)`.as(
        'rooms_count'
      ),
      sql<
        string | null
      >`(SELECT photos.id FROM photos WHERE photos.hotel_id = hotels.id ORDER BY photos.position LIMIT 1)`.as(
        'cover_photo_id'
      ),
    ])
    .where(buildHotelFilter(search))
    .orderBy('hotels.name')
    .orderBy('hotels.id')
    .limit(window.limit)
    .offset(window.offset)
    .execute();
}

export async function countHotels(db: Executor, search: string | undefined): Promise<number> {
  const row = await db
    .selectFrom('hotels')
    .select(sql<number>`count(*)::int`.as('total'))
    .where(buildHotelFilter(search))
    .executeTakeFirstOrThrow();
  return row.total;
}

export interface ReceptionistRow {
  readonly id: string;
  readonly first_name: string | null;
  readonly last_name: string | null;
  readonly email: string;
}

const RECEPTIONIST_COLUMNS = [
  'users.id',
  'users.first_name',
  'users.last_name',
  'users.email',
] as const;

/** The ACTIVE receptionists that match the search (a part of the name or the e-mail). */
const buildReceptionistFilter =
  (search: string | undefined) => (eb: ExpressionBuilder<Database, 'users'>) => {
    const active = eb.and([
      eb('users.role', '=', Role.Receptionist),
      eb('users.status', '=', UserStatus.Active),
    ]);
    if (!search) return active;
    const pattern = buildContainsPattern(search);
    return eb.and([
      active,
      eb.or([eb('users.email', 'ilike', pattern), eb(FULL_NAME_SQL, 'ilike', pattern)]),
    ]);
  };

/** A page of the ACTIVE receptionists by name, then by id. */
export function listActiveReceptionistRows(
  db: Executor,
  search: string | undefined,
  window: PageWindow
): Promise<ReceptionistRow[]> {
  return db
    .selectFrom('users')
    .select(RECEPTIONIST_COLUMNS)
    .where(buildReceptionistFilter(search))
    .orderBy('users.first_name')
    .orderBy('users.last_name')
    .orderBy('users.id')
    .limit(window.limit)
    .offset(window.offset)
    .execute();
}

export async function countActiveReceptionists(
  db: Executor,
  search: string | undefined
): Promise<number> {
  const row = await db
    .selectFrom('users')
    .select(sql<number>`count(*)::int`.as('total'))
    .where(buildReceptionistFilter(search))
    .executeTakeFirstOrThrow();
  return row.total;
}

/** Every receptionist assigned to the hotel, whatever their state, by name, then by id. */
export function listReceptionistRowsOfHotel(
  db: Executor,
  hotelId: string
): Promise<ReceptionistRow[]> {
  return db
    .selectFrom('hotel_receptionists')
    .innerJoin('users', 'users.id', 'hotel_receptionists.user_id')
    .select(RECEPTIONIST_COLUMNS)
    .where('hotel_receptionists.hotel_id', '=', hotelId)
    .orderBy('users.first_name')
    .orderBy('users.last_name')
    .orderBy('users.id')
    .execute();
}

/** The hotels, not deleted, each of these receptionists serves. */
export function listServedHotels(
  db: Executor,
  userIds: readonly string[]
): Promise<{ user_id: string; hotel_id: string }[]> {
  if (!userIds.length) return Promise.resolve([]);
  return selectLiveAssignments(db, userIds)
    .select(['hotel_receptionists.user_id', 'hotel_receptionists.hotel_id'])
    .orderBy('hotel_receptionists.hotel_id')
    .execute();
}

export interface LockedReceptionist {
  readonly id: string;
  readonly role: Role;
  readonly status: UserStatus;
}

/** The users' rows, locked in id order until the transaction ends: two saves that name one receptionist run one after the other. */
export function lockUsers(db: Executor, userIds: readonly string[]): Promise<LockedReceptionist[]> {
  return db
    .selectFrom('users')
    .select(['id', 'role', 'status'])
    .where('id', 'in', [...userIds])
    .orderBy('id')
    .forUpdate()
    .execute();
}

/** For each of these receptionists, how many hotels other than this one, not deleted, they serve. */
export async function countOtherServedHotels(
  db: Executor,
  userIds: readonly string[],
  hotelId: string
): Promise<{ user_id: string; hotels: number }[]> {
  return db
    .selectFrom('hotel_receptionists')
    .innerJoin('hotels', 'hotels.id', 'hotel_receptionists.hotel_id')
    .select(['hotel_receptionists.user_id', sql<number>`count(*)::int`.as('hotels')])
    .where('hotel_receptionists.user_id', 'in', [...userIds])
    .where('hotel_receptionists.hotel_id', '<>', hotelId)
    .where('hotels.deleted_at', 'is', null)
    .groupBy('hotel_receptionists.user_id')
    .execute();
}

/** Which of these receptionists the hotel has already. */
export async function listAssignedUserIds(
  db: Executor,
  hotelId: string,
  userIds: readonly string[]
): Promise<string[]> {
  const rows = await db
    .selectFrom('hotel_receptionists')
    .select('user_id')
    .where('hotel_id', '=', hotelId)
    .where('user_id', 'in', [...userIds])
    .execute();
  return rows.map(row => row.user_id);
}

/** What a deleted hotel left behind counts for nothing: it goes when the receptionist is assigned to another (data-model.md). */
export async function deleteAssignmentsToDeletedHotels(
  db: Executor,
  userIds: readonly string[]
): Promise<void> {
  await db
    .deleteFrom('hotel_receptionists')
    .where('user_id', 'in', [...userIds])
    .where(
      'hotel_id',
      'in',
      db.selectFrom('hotels').select('id').where('deleted_at', 'is not', null)
    )
    .execute();
}

/** The hotel keeps the receptionists of its save and no others. */
export async function deleteAssignmentsExcept(
  db: Executor,
  hotelId: string,
  keptUserIds: readonly string[]
): Promise<void> {
  await db
    .deleteFrom('hotel_receptionists')
    .where('hotel_id', '=', hotelId)
    .$if(keptUserIds.length > 0, query => query.where('user_id', 'not in', [...keptUserIds]))
    .execute();
}

export async function insertAssignments(
  db: Executor,
  hotelId: string,
  userIds: readonly string[]
): Promise<void> {
  await insertHotelAssignmentRows(
    db,
    userIds.map(userId => ({ hotel_id: hotelId, user_id: userId }))
  );
}

/** The ids of the hotel's photos in their order. */

/** The ids of the hotel's rooms that are not deleted, locked in id order until the transaction ends: a booking of one of them waits (BKG-RES-003). */
export async function lockRoomIdsOfHotel(db: Executor, hotelId: string): Promise<string[]> {
  const rows = await db
    .selectFrom('rooms')
    .select('id')
    .where('hotel_id', '=', hotelId)
    .where('deleted_at', 'is', null)
    .orderBy('id')
    .forUpdate()
    .execute();
  return rows.map(row => row.id);
}

/** Marks the hotel and its rooms deleted at the instant; nothing brings them back (data-model.md, Deletion). */
export async function markHotelDeleted(db: Executor, hotelId: string, at: Date): Promise<void> {
  await db
    .updateTable('rooms')
    .set({ deleted_at: at })
    .where('hotel_id', '=', hotelId)
    .where('deleted_at', 'is', null)
    .execute();
  await db.updateTable('hotels').set({ deleted_at: at }).where('id', '=', hotelId).execute();
}
