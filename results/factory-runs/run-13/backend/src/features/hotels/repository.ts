import { sql, type ExpressionBuilder, type RawBuilder, type Selectable } from 'kysely';
import type { Executor } from '../../core/db.ts';
import { StoredBookingStatus, type Database } from '../../core/db-schema.ts';
import type { Amenity } from '../../core/amenity.ts';
import { buildContainsPattern, type PageWindow } from '../../core/page.ts';
import { countRooms } from '../../core/room-rows.ts';
import type { RoomCategory } from '../../core/room-category.ts';
import { DestinationKind, HotelSort } from './schemas.ts';

export type FreeRoomRow = Selectable<Database['rooms']>;

/** How many rooms a unit has: the bucket `3+` is at least 3 (`max` left out). */
export interface RoomsRange {
  readonly min: number;
  readonly max?: number;
}

/** What a search of free rooms asks for: the hotel, the stay as a `daterange` text, the party, and the optional filters. */
export interface FreeRoomFilter {
  readonly hotelId: string;
  readonly stay: string;
  readonly guests?: number;
  readonly rooms?: RoomsRange;
  readonly category?: RoomCategory;
  /** The booking being changed: its own stay does not hold the room (BKG-LC-002). */
  readonly exceptBookingId?: string;
}

/** The score of a hotel: the mean of its reviews' ratings and how many had one. */
export interface ScoreRow {
  readonly average: string | null;
  readonly ratings: number;
}

/** The states that hold a stay (BKG-LC-001): a rejected or a cancelled booking frees it. */
const ACTIVE_STATUSES = [
  StoredBookingStatus.Requested,
  StoredBookingStatus.NeedsCall,
  StoredBookingStatus.Confirmed,
];

/** No active booking of the room overlaps the stay (BKG-INV-001). */
const isFreeIn = (
  eb: ExpressionBuilder<Database, 'rooms'>,
  fit: { stay: string; exceptBookingId?: string }
) =>
  eb.not(
    eb.exists(
      eb
        .selectFrom('bookings')
        .select('bookings.id')
        .whereRef('bookings.room_id', '=', 'rooms.id')
        .where('bookings.status', 'in', ACTIVE_STATUSES)
        .where(sql<boolean>`bookings.stay && ${fit.stay}::daterange`)
        .$if(fit.exceptBookingId !== undefined, bookings =>
          bookings.where('bookings.id', '<>', fit.exceptBookingId as string)
        )
    )
  );

/** What a room must be for a search: not deleted, holding the party when it is named, free in the stay when it is named. */
interface RoomFit {
  readonly guests?: number;
  readonly stay?: string;
  readonly exceptBookingId?: string;
}

/** The conditions a room meets to be offered (BKG-INV-001, BKG-INV-002): one definition for a hotel's page and for the list. */
function buildRoomFitConditions(eb: ExpressionBuilder<Database, 'rooms'>, fit: RoomFit) {
  const conditions = [eb('rooms.deleted_at', 'is', null)];
  if (fit.guests !== undefined) conditions.push(eb('rooms.capacity', '>=', fit.guests));
  if (fit.stay !== undefined)
    conditions.push(isFreeIn(eb, { stay: fit.stay, exceptBookingId: fit.exceptBookingId }));
  return conditions;
}

/** The rooms of the hotel that hold the party, are not deleted and have no active booking overlapping the stay (BKG-INV-001, BKG-INV-002). */
const buildFreeRoomFilter =
  (filter: FreeRoomFilter) => (eb: ExpressionBuilder<Database, 'rooms'>) => {
    const conditions = [
      eb('rooms.hotel_id', '=', filter.hotelId),
      ...buildRoomFitConditions(eb, filter),
    ];
    if (filter.rooms) conditions.push(eb('rooms.rooms_count', '>=', filter.rooms.min));
    if (filter.rooms?.max !== undefined)
      conditions.push(eb('rooms.rooms_count', '<=', filter.rooms.max));
    if (filter.category) conditions.push(eb('rooms.category', '=', filter.category));
    return eb.and(conditions);
  };

/** A page of the free rooms: cheapest first, then by name, then by id. */
export function listFreeRooms(
  db: Executor,
  filter: FreeRoomFilter,
  window: PageWindow
): Promise<FreeRoomRow[]> {
  return db
    .selectFrom('rooms')
    .selectAll()
    .where(buildFreeRoomFilter(filter))
    .orderBy('price_per_night')
    .orderBy('name')
    .orderBy('id')
    .limit(window.limit)
    .offset(window.offset)
    .execute();
}

export const countFreeRooms = (db: Executor, filter: FreeRoomFilter): Promise<number> =>
  countRooms(db, buildFreeRoomFilter(filter));

/** The categories of the hotel's own rooms that are not deleted, by name. */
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

/** The mean of the ratings of the reviews of each hotel's bookings, also of rooms since deleted (BKG-REV-001); a hotel without a review has no row. */
export function listScores(
  db: Executor,
  hotelIds: readonly string[]
): Promise<(ScoreRow & { hotel_id: string })[]> {
  if (!hotelIds.length) return Promise.resolve([]);
  return db
    .selectFrom('reviews')
    .innerJoin('bookings', 'bookings.id', 'reviews.booking_id')
    .innerJoin('rooms', 'rooms.id', 'bookings.room_id')
    .select(eb => [
      'rooms.hotel_id',
      eb.fn.avg<string | null>('reviews.rating').as('average'),
      eb.fn.count<number>('reviews.rating').as('ratings'),
    ])
    .where('rooms.hotel_id', 'in', [...hotelIds])
    .groupBy('rooms.hotel_id')
    .execute();
}

/** A hotel no review has rated. */
export const NO_SCORE: ScoreRow = { average: null, ratings: 0 };

/** One hotel's score: no review is the mean of nothing and no ratings. */
export async function readScore(db: Executor, hotelId: string): Promise<ScoreRow> {
  const [row] = await listScores(db, [hotelId]);
  return row ?? NO_SCORE;
}

/** Which hotels a search looks at: one city or one hotel, or all of them. */
export interface CatalogScope {
  readonly city?: string;
  readonly hotelId?: string;
}

/** The stay of a search: its `daterange` text, and the time zones in which it is a stay the product books (BKG-INV-003, BKG-INV-004). */
export interface CatalogStay {
  readonly range: string;
  readonly timeZones: readonly string[];
}

/** What a search of the hotels asks for; none of it is required. */
export interface CatalogFilter extends CatalogScope {
  readonly guests?: number;
  readonly stay?: CatalogStay;
  readonly priceFrom?: number;
  readonly priceTo?: number;
  readonly amenities?: readonly Amenity[];
  /** The booking being changed: its own stay does not hold a room (BKG-LC-002). */
  readonly exceptBookingId?: string;
}

/** The bookings that make a hotel popular: all but the ones the hotel turned down or the customer cancelled (BKG-HOME-001). */
const UNCOUNTED_STATUSES = [StoredBookingStatus.Rejected, StoredBookingStatus.Cancelled];

/** The window of popularity: bookings made after `since` and up to `until`. */
export interface PopularityWindow {
  readonly since: Date;
  readonly until: Date;
}

export interface CatalogRow {
  readonly id: string;
  readonly name: string;
  readonly city: string;
  readonly country: string;
  readonly stars: number;
  readonly amenities: string[];
  readonly price_from: string;
  readonly popularity: number;
}

/** The bookings made in the window for the rooms of the hotel in question: its popularity (BKG-HOME-001). */
const selectPopularity = (eb: ExpressionBuilder<Database, 'hotels'>, window: PopularityWindow) =>
  eb
    .selectFrom('bookings')
    .innerJoin('rooms as booked', 'booked.id', 'bookings.room_id')
    .select(inner => inner.fn.countAll<number>().as('bookings_made'))
    .whereRef('booked.hotel_id', '=', 'hotels.id')
    .where('bookings.created_at', '>', window.since)
    .where('bookings.created_at', '<=', window.until)
    .where('bookings.status', 'not in', UNCOUNTED_STATUSES);

/** The hotels a search looks at: not deleted, of the city or the one hotel named. */
const buildScopeFilter = (scope: CatalogScope) => (eb: ExpressionBuilder<Database, 'hotels'>) => {
  const conditions = [eb('hotels.deleted_at', 'is', null)];
  if (scope.city !== undefined) conditions.push(eb('hotels.city', '=', scope.city));
  if (scope.hotelId !== undefined) conditions.push(eb('hotels.id', '=', scope.hotelId));
  return eb.and(conditions);
};

/** The time zones of the hotels a search looks at: the zones in which its stay is valid are the hotels it can list. */
export async function listTimeZones(db: Executor, scope: CatalogScope): Promise<string[]> {
  const rows = await db
    .selectFrom('hotels')
    .select('hotels.time_zone')
    .distinct()
    .where(buildScopeFilter(scope))
    .execute();
  return rows.map(row => row.time_zone);
}

/** The cheapest room of each hotel that fits the party and the stay: a hotel without one has no row, so it is never listed. */
const selectOffers = (db: Executor, filter: CatalogFilter) =>
  db
    .selectFrom('rooms')
    .select(eb => ['rooms.hotel_id', eb.fn.min<string>('rooms.price_per_night').as('price_from')])
    .where(eb =>
      eb.and(
        buildRoomFitConditions(eb, {
          guests: filter.guests,
          stay: filter.stay?.range,
          exceptBookingId: filter.exceptBookingId,
        })
      )
    )
    .groupBy('rooms.hotel_id');

/** The hotels of a search, each with its price from; the filters of the hotel and of the price are applied here. */
function selectMatchedHotels(db: Executor, filter: CatalogFilter) {
  let query = db
    .selectFrom(selectOffers(db, filter).as('offers'))
    .innerJoin('hotels', 'hotels.id', 'offers.hotel_id')
    .where(buildScopeFilter(filter));
  if (filter.stay)
    query = query.where(sql<boolean>`hotels.time_zone = ANY(${[...filter.stay.timeZones]})`);
  if (filter.amenities?.length)
    query = query.where(sql<boolean>`hotels.amenities @> ${[...filter.amenities]}::text[]`);
  if (filter.priceFrom !== undefined)
    query = query.where('offers.price_from', '>=', String(filter.priceFrom));
  if (filter.priceTo !== undefined)
    query = query.where('offers.price_from', '<=', String(filter.priceTo));
  return query;
}

export interface HotelOptionRow {
  readonly id: string;
  readonly name: string;
  readonly city: string;
  readonly time_zone: string;
}

/** A page of the hotels of a search as options to choose from, by name, then by id (BKG-LC-002). */
export function listHotelOptionRows(
  db: Executor,
  filter: CatalogFilter,
  window: PageWindow
): Promise<HotelOptionRow[]> {
  return selectMatchedHotels(db, filter)
    .select(['hotels.id', 'hotels.name', 'hotels.city', 'hotels.time_zone'])
    .orderBy('hotels.name')
    .orderBy('hotels.id')
    .limit(window.limit)
    .offset(window.offset)
    .execute();
}

/** How the hotels of a page are ordered first; then by name, then by id (BKG-RES-002). */
const SORT_ORDERS: Record<HotelSort, { column: RawBuilder<unknown>; descending: boolean }> = {
  [HotelSort.PopularityDesc]: { column: sql.ref('popularity'), descending: true },
  [HotelSort.PriceAsc]: { column: sql.ref('offers.price_from'), descending: false },
  [HotelSort.PriceDesc]: { column: sql.ref('offers.price_from'), descending: true },
};

/** One query: the hotels of the search with their popularity, ordered, one page of them (BKG-RES-002). */
export function listCatalogRows(
  db: Executor,
  filter: CatalogFilter,
  options: { sort: HotelSort; popularity: PopularityWindow; window: PageWindow }
): Promise<CatalogRow[]> {
  const order = SORT_ORDERS[options.sort];
  return selectMatchedHotels(db, filter)
    .select(eb => [
      'hotels.id',
      'hotels.name',
      'hotels.city',
      'hotels.country',
      'hotels.stars',
      'hotels.amenities',
      'offers.price_from',
      selectPopularity(eb, options.popularity).as('popularity'),
    ])
    .orderBy(order.column, order.descending ? 'desc' : 'asc')
    .orderBy('hotels.name')
    .orderBy('hotels.id')
    .limit(options.window.limit)
    .offset(options.window.offset)
    .execute() as Promise<CatalogRow[]>;
}

/** How many hotels the search finds, with the same filters as the page (never counted in memory). */
export async function countCatalogRows(db: Executor, filter: CatalogFilter): Promise<number> {
  const row = await selectMatchedHotels(db, filter)
    .select(eb => eb.fn.countAll<number>().as('total'))
    .executeTakeFirstOrThrow();
  return Number(row.total);
}

/** A hotel that can be booked has a room that is not deleted. */
const hasLiveRoom = (eb: ExpressionBuilder<Database, 'hotels'>) =>
  eb.exists(
    eb
      .selectFrom('rooms')
      .select('rooms.id')
      .whereRef('rooms.hotel_id', '=', 'hotels.id')
      .where('rooms.deleted_at', 'is', null)
  );

export interface DestinationRow {
  readonly kind: DestinationKind;
  readonly name: string;
  readonly city: string;
  readonly hotel_id: string | null;
}

/** The cities, then the hotels, that can be booked and whose name holds the text: one source for the page and its count. */
function selectDestinations(db: Executor, text: string) {
  const pattern = buildContainsPattern(text);
  const selectBookableHotels = () =>
    db.selectFrom('hotels').where('hotels.deleted_at', 'is', null).where(hasLiveRoom);
  const cities = selectBookableHotels()
    .select([
      sql<DestinationKind>`${DestinationKind.City}::text`.as('kind'),
      'hotels.city as name',
      'hotels.city',
      sql<string | null>`NULL::uuid`.as('hotel_id'),
    ])
    .where('hotels.city', 'ilike', pattern)
    .groupBy('hotels.city');
  const hotels = selectBookableHotels()
    .select([
      sql<DestinationKind>`${DestinationKind.Hotel}::text`.as('kind'),
      'hotels.name',
      'hotels.city',
      sql<string | null>`hotels.id`.as('hotel_id'),
    ])
    .where('hotels.name', 'ilike', pattern);
  return cities.unionAll(hotels).as('destinations');
}

/** A page of the destinations: the cities first (`CITY` sorts before `HOTEL`), each kind by name, then by id. */
export function listDestinationRows(
  db: Executor,
  text: string,
  window: PageWindow
): Promise<DestinationRow[]> {
  return db
    .selectFrom(selectDestinations(db, text))
    .selectAll()
    .orderBy('kind')
    .orderBy('name')
    .orderBy('hotel_id')
    .limit(window.limit)
    .offset(window.offset)
    .execute();
}

export async function countDestinationRows(db: Executor, text: string): Promise<number> {
  const row = await db
    .selectFrom(selectDestinations(db, text))
    .select(eb => eb.fn.countAll<number>().as('total'))
    .executeTakeFirstOrThrow();
  return Number(row.total);
}

export interface PopularRow {
  readonly id: string;
  readonly name: string;
  readonly city: string;
  readonly stars: number;
  readonly time_zone: string;
}

/** The most popular hotels that are not deleted, also those without a room or a booking: most bookings first, then by name, then by id (BKG-HOME-001). */
export function listPopularRows(
  db: Executor,
  popularity: PopularityWindow,
  limit: number
): Promise<PopularRow[]> {
  return db
    .selectFrom('hotels')
    .select(['hotels.id', 'hotels.name', 'hotels.city', 'hotels.stars', 'hotels.time_zone'])
    .where('hotels.deleted_at', 'is', null)
    .orderBy(eb => selectPopularity(eb, popularity), 'desc')
    .orderBy('hotels.name')
    .orderBy('hotels.id')
    .limit(limit)
    .execute();
}
