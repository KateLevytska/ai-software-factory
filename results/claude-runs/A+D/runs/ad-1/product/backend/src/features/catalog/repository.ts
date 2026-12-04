// Queries of the catalog: free rooms with the overlap definition of the write path (BKG-INV-001),
// hotels with their price from, popularity and score, all filtered and paged in SQL (BKG-RES-002).
import { sql, type ExpressionBuilder, type Selectable } from 'kysely';
import { BookingStatus, HOLDING_STATUSES } from '../../core/booking.ts';
import type { Executor } from '../../core/db.ts';
import { fetchPage } from '../../core/paging.ts';
import type { Database, HotelsTable, RoomsTable } from '../../core/db-schema.ts';
import type { Stay } from '../../core/stay.ts';

export type RoomRow = Selectable<RoomsTable>;
export type HotelRow = Selectable<HotelsTable>;

/** Days that count for popularity: bookings made in `(now − 30 days, now]` (BKG-HOME-001). */
const POPULARITY_DAYS = 30;
/** A booking that never was or no longer is: not counted for popularity. */
const NOT_COUNTED: readonly string[] = [BookingStatus.Rejected, BookingStatus.Cancelled];

/** The room has no booking holding a night of the stay; the booking being changed does not count. */
function isRoomFree(stay: Stay, excludeBookingId?: string) {
  return (eb: ExpressionBuilder<Database, 'rooms'>) =>
    eb.not(
      eb.exists(
        eb
          .selectFrom('bookings')
          .select(sql`1`.as('one'))
          .whereRef('bookings.room_id', '=', 'rooms.id')
          .where('bookings.status', 'in', HOLDING_STATUSES)
          .where('bookings.check_in', '<', stay.checkOut)
          .where('bookings.check_out', '>', stay.checkIn)
          .$if(Boolean(excludeBookingId), query =>
            query.where('bookings.id', '<>', excludeBookingId ?? '')
          )
      )
    );
}

/** The hotel's mean rating (one decimal) and the number of ratings (BKG-REV-001). */
const selectScore = sql<string | null>`(
  SELECT round(avg(reviews.rating)::numeric, 1) FROM reviews
  WHERE reviews.hotel_id = hotels.id AND reviews.rating IS NOT NULL)`;
const selectRatingCount = sql<string>`(
  SELECT count(reviews.rating) FROM reviews WHERE reviews.hotel_id = hotels.id)`;
const selectCoverKey = sql<string | null>`(
  SELECT hotel_photos.file_key FROM hotel_photos
  WHERE hotel_photos.hotel_id = hotels.id ORDER BY hotel_photos.position LIMIT 1)`;

/** Bookings of the hotel made in the last 30 days that were not cancelled or rejected. */
function selectPopularity(now: Date) {
  return sql<string>`(
    SELECT count(*) FROM bookings
    WHERE bookings.hotel_id = hotels.id
      AND bookings.status NOT IN (${sql.join(NOT_COUNTED)})
      AND bookings.created_at > ${now}::timestamptz - make_interval(days => ${POPULARITY_DAYS})
      AND bookings.created_at <= ${now}::timestamptz)`;
}

export interface HotelFilters {
  readonly city?: string;
  readonly hotelId?: string;
  readonly stay?: Stay;
  readonly guests?: number;
  readonly amenities?: readonly string[];
  /** The booking being changed: its own nights count as free (BKG-LC-002). */
  readonly excludeBookingId?: string;
}

/** Rooms of the hotel that hold the party and, with a stay, are free for it (BKG-RES-002). */
function selectEligibleRooms(eb: ExpressionBuilder<Database, 'hotels'>, filters: HotelFilters) {
  const { guests, stay, excludeBookingId } = filters;
  return eb
    .selectFrom('rooms')
    .whereRef('rooms.hotel_id', '=', 'hotels.id')
    .where('rooms.deleted_at', 'is', null)
    .$if(guests !== undefined, query => query.where('rooms.capacity', '>=', guests ?? 0))
    .$if(stay !== undefined, query =>
      query.where(isRoomFree(stay ?? { checkIn: '', checkOut: '' }, excludeBookingId))
    );
}

/** Every hotel the filters keep, with what a card shows; the price from is null when none can be booked. */
function selectHotelCards(db: Executor, filters: HotelFilters, now: Date) {
  return db
    .selectFrom('hotels')
    .where('hotels.deleted_at', 'is', null)
    .$if(Boolean(filters.city), query => query.where('hotels.city', '=', filters.city ?? ''))
    .$if(Boolean(filters.hotelId), query => query.where('hotels.id', '=', filters.hotelId ?? ''))
    .$if(Boolean(filters.amenities?.length), query =>
      query.where('hotels.amenities', '@>', sql<string[]>`${filters.amenities ?? []}::text[]`)
    )
    .select(eb => [
      'hotels.id',
      'hotels.name',
      'hotels.city',
      'hotels.country',
      'hotels.stars',
      'hotels.amenities',
      selectCoverKey.as('cover_key'),
      selectScore.as('score'),
      selectRatingCount.as('rating_count'),
      selectPopularity(now).as('popularity'),
      selectEligibleRooms(eb, filters)
        .select(inner => inner.fn.min('rooms.price_per_night').as('price'))
        .as('price_from'),
    ]);
}

/** What the hotels list is ordered by. */
export enum HotelOrder {
  Popularity = 'popularity',
  Price = 'price',
}

export interface HotelListOptions {
  readonly filters: HotelFilters;
  readonly priceMin?: string;
  readonly priceMax?: string;
  readonly order: HotelOrder;
  readonly descending: boolean;
  readonly page: number;
  readonly size: number;
  readonly now: Date;
}

export interface HotelCardRow {
  readonly id: string;
  readonly name: string;
  readonly city: string;
  readonly country: string;
  readonly stars: number;
  readonly amenities: string[];
  readonly cover_key: string | null;
  readonly score: string | null;
  readonly rating_count: string;
  readonly popularity: string;
  readonly price_from: string | null;
}

/** One page of the bookable hotels and their total, both with the same filters (BKG-RES-002). */
export async function listHotelCards(
  db: Executor,
  options: HotelListOptions
): Promise<{ rows: HotelCardRow[]; total: number }> {
  const direction = options.descending ? 'desc' : 'asc';
  const cards = db
    .selectFrom(selectHotelCards(db, options.filters, options.now).as('card'))
    .where('card.price_from', 'is not', null)
    .$if(options.priceMin !== undefined, query =>
      query.where('card.price_from', '>=', options.priceMin ?? '0')
    )
    .$if(options.priceMax !== undefined, query =>
      query.where('card.price_from', '<=', options.priceMax ?? '0')
    );
  return fetchPage(options, {
    readRows: (limit, offset) =>
      cards
        .selectAll('card')
        .$if(options.order === HotelOrder.Popularity, query =>
          query.orderBy('card.popularity', direction)
        )
        .$if(options.order === HotelOrder.Price, query =>
          query.orderBy('card.price_from', direction)
        )
        .orderBy('card.name')
        .orderBy('card.id')
        .limit(limit)
        .offset(offset)
        .execute(),
    readCount: () =>
      cards.select(eb => eb.fn.countAll<string>().as('count')).executeTakeFirstOrThrow(),
  });
}

export interface PopularHotelRow {
  readonly id: string;
  readonly name: string;
  readonly city: string;
  readonly stars: number;
  readonly cover_key: string | null;
  readonly popularity: string;
  readonly free_rooms: string;
}

/** The most popular bookable hotels with their rooms free tonight in each hotel's zone (BKG-HOME-001). */
export async function listPopularHotels(
  db: Executor,
  limit: number,
  now: Date
): Promise<PopularHotelRow[]> {
  const tonight = sql<string>`(${now}::timestamptz AT TIME ZONE hotels.time_zone)::date`;
  return db
    .selectFrom('hotels')
    .where('hotels.deleted_at', 'is', null)
    .where(hasRooms)
    .select([
      'hotels.id',
      'hotels.name',
      'hotels.city',
      'hotels.stars',
      selectCoverKey.as('cover_key'),
      selectPopularity(now).as('popularity'),
      sql<string>`(
        SELECT count(*) FROM rooms
        WHERE rooms.hotel_id = hotels.id AND rooms.deleted_at IS NULL
          AND NOT EXISTS (
            SELECT 1 FROM bookings
            WHERE bookings.room_id = rooms.id
              AND bookings.status IN (${sql.join(HOLDING_STATUSES)})
              AND bookings.check_in < ${tonight} + 1
              AND bookings.check_out > ${tonight}))`.as('free_rooms'),
    ])
    .orderBy('popularity', 'desc')
    .orderBy('hotels.name')
    .orderBy('hotels.id')
    .limit(limit)
    .execute();
}

/** The hotel has a room (not deleted). */
function hasRooms(eb: ExpressionBuilder<Database, 'hotels'>) {
  return eb.exists(
    eb
      .selectFrom('rooms')
      .select(sql`1`.as('one'))
      .whereRef('rooms.hotel_id', '=', 'hotels.id')
      .where('rooms.deleted_at', 'is', null)
  );
}

/** Cities, then hotels, that have rooms: what the destination field offers (BKG-RES-002). */
export async function listBookableHotelNames(
  db: Executor
): Promise<{ id: string; name: string; city: string }[]> {
  return db
    .selectFrom('hotels')
    .where('hotels.deleted_at', 'is', null)
    .where(hasRooms)
    .select(['hotels.id', 'hotels.name', 'hotels.city'])
    .orderBy('hotels.name')
    .orderBy('hotels.id')
    .execute();
}

export type HotelDetailsRow = HotelRow & { score: string | null; rating_count: string };

export async function findHotel(db: Executor, id: string): Promise<HotelDetailsRow | undefined> {
  return db
    .selectFrom('hotels')
    .selectAll('hotels')
    .select([selectScore.as('score'), selectRatingCount.as('rating_count')])
    .where('hotels.id', '=', id)
    .where('hotels.deleted_at', 'is', null)
    .executeTakeFirst();
}

export async function listHotelPhotoKeys(db: Executor, hotelId: string): Promise<string[]> {
  const rows = await db
    .selectFrom('hotel_photos')
    .select('file_key')
    .where('hotel_id', '=', hotelId)
    .orderBy('position')
    .execute();
  return rows.map(row => row.file_key);
}

/** The photos of rooms, each room's in order. */
export async function listRoomPhotoKeys(
  db: Executor,
  roomIds: readonly string[]
): Promise<Map<string, string[]>> {
  const photos = new Map<string, string[]>();
  if (roomIds.length === 0) return photos;
  const rows = await db
    .selectFrom('room_photos')
    .select(['room_id', 'file_key'])
    .where('room_id', 'in', roomIds)
    .orderBy('room_id')
    .orderBy('position')
    .execute();
  for (const row of rows)
    photos.set(row.room_id, [...(photos.get(row.room_id) ?? []), row.file_key]);
  return photos;
}

export interface RoomSearch {
  readonly hotelId: string;
  readonly stay: Stay;
  readonly guests: number;
  readonly rooms?: number;
  readonly roomsOpenEnded: number;
  readonly category?: string;
  readonly excludeBookingId?: string;
}

/** The hotel's rooms that hold the party and are free for the stay, cheapest first (BKG-RES-001). */
export async function listFreeRooms(db: Executor, search: RoomSearch): Promise<RoomRow[]> {
  const { rooms, roomsOpenEnded } = search;
  return db
    .selectFrom('rooms')
    .selectAll('rooms')
    .where('rooms.hotel_id', '=', search.hotelId)
    .where('rooms.deleted_at', 'is', null)
    .where('rooms.capacity', '>=', search.guests)
    .where(isRoomFree(search.stay, search.excludeBookingId))
    .$if(rooms !== undefined, query =>
      rooms === roomsOpenEnded
        ? query.where('rooms.rooms', '>=', roomsOpenEnded)
        : query.where('rooms.rooms', '=', rooms ?? 0)
    )
    .$if(Boolean(search.category), query =>
      query.where('rooms.category', '=', search.category ?? '')
    )
    .orderBy('rooms.price_per_night')
    .orderBy('rooms.name')
    .orderBy('rooms.id')
    .execute();
}

/** The categories of all the hotel's rooms, sorted (BKG-RES-001). */
export async function listCategories(db: Executor, hotelId: string): Promise<string[]> {
  const rows = await db
    .selectFrom('rooms')
    .select('category')
    .distinct()
    .where('hotel_id', '=', hotelId)
    .where('deleted_at', 'is', null)
    .orderBy('category')
    .execute();
  return rows.map(row => row.category);
}
