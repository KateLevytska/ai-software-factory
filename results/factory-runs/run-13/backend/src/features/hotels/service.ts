// The hotel's public page and its rooms free for a stay (UC-3, BKG-RES-001). Both only read: the free
// rooms are advisory, a booking's own transaction is the authority (BKG-INV-001).
import type { Amenity } from '../../core/amenity.ts';
import type { Executor } from '../../core/db.ts';
import type { Deps } from '../../core/deps.ts';
import { buildFieldViolation, RuleViolation } from '../../core/errors.ts';
import { readLiveHotel } from '../../core/hotel-rows.ts';
import { describeHotel } from '../../core/hotel-schema.ts';
import { buildMoney } from '../../core/money.ts';
import type { HotelOption, RoomOffer } from '../../core/offer-schema.ts';
import { loadPage, readPageRequest, type Page } from '../../core/page.ts';
import {
  listCoverPhotoIds,
  listPhotoIdsOfHotel,
  listPhotoIdsOfRooms,
} from '../../core/photo-places.ts';
import { PRODUCT_CONFIG } from '../../core/product.config.ts';
import { RuleId } from '../../core/rule-id.ts';
import {
  buildNightRange,
  buildStayRange,
  checkStay,
  computeStayPrice,
  countNights,
} from '../../core/stay.ts';
import { describePhoto } from '../photos/service.ts';
import {
  countCatalogRows,
  countDestinationRows,
  countFreeRooms,
  listCatalogRows,
  listCategories,
  listDestinationRows,
  listFreeRooms,
  listHotelOptionRows,
  listPopularRows,
  listScores,
  listTimeZones,
  NO_SCORE,
  readScore,
  type CatalogFilter,
  type CatalogRow,
  type FreeRoomFilter,
  type FreeRoomRow,
  type PopularRow,
  type RoomsRange,
  type ScoreRow,
} from './repository.ts';
import type { RoomCategory } from '../../core/room-category.ts';
import {
  HotelSort,
  type Destination,
  type DestinationQuery,
  type FreeRoomsQuery,
  type HotelCard,
  type HotelDetails,
  type HotelSearchQuery,
  type PopularHotelList,
  type PopularQuery,
} from './schemas.ts';

const MS_PER_DAY = 86_400_000;
/** The popularity of a hotel is the bookings made in the last 30 days (BKG-HOME-001). */
const POPULARITY_DAYS = 30;
/** The zone "today" is read in when no hotel is in question: the period is still checked. */
const FALLBACK_ZONE = 'UTC';
/** At most two amenities are shown on a card (BKG-RES-002). */
const CARD_AMENITIES = 2;

const CITY_AND_HOTEL = 'Choose a city or one hotel, not both.';
const PRICE_RANGE_REVERSED = 'The highest price cannot be below the lowest one.';
const STAY_NEEDS_CHECK_OUT = 'A stay needs a check-out date together with the check-in date.';
const STAY_NEEDS_CHECK_IN = 'A stay needs a check-in date together with the check-out date.';

/** The score is shown with one decimal (BKG-REV-001). */
const SCORE_DECIMALS = 1;

/** `null` until a review has a rating (BKG-REV-001); else the mean on one decimal and how many ratings it is of. */
function buildScore(row: ScoreRow): Pick<HotelDetails, 'score' | 'reviewCount'> {
  const ratings = Number(row.ratings);
  if (row.average === null || ratings === 0) return { score: null, reviewCount: null };
  return { score: Number(Number(row.average).toFixed(SCORE_DECIMALS)), reviewCount: ratings };
}

/** The hotel's public page: its details, photos in order, map, the categories of its own rooms and its score. */
export async function getHotelDetails(deps: Deps, hotelId: string): Promise<HotelDetails> {
  const hotel = await readLiveHotel(deps.db, hotelId);
  const [photoIds, categories, score] = await Promise.all([
    listPhotoIdsOfHotel(deps.db, hotel.id),
    listCategories(deps.db, hotel.id),
    readScore(deps.db, hotel.id),
  ]);
  return {
    ...describeHotel(hotel),
    photos: photoIds.map(describePhoto),
    categories: categories as RoomCategory[],
    ...buildScore(score),
  };
}

/** The rooms a bucket of `domain.stay.roomsBuckets` stands for: `2` is two, `3+` is three and more. */
function parseRoomsBucket(bucket: string): RoomsRange {
  const count = Number.parseInt(bucket, 10);
  return bucket.endsWith('+') ? { min: count } : { min: count, max: count };
}

/** The offers of rooms: their photos are read together, the prices are the room's price and nights × it. */
async function buildOffers(
  db: Executor,
  rows: FreeRoomRow[],
  nights: number
): Promise<RoomOffer[]> {
  const photos = await listPhotoIdsOfRooms(
    db,
    rows.map(row => row.id)
  );
  return rows.map(row => ({
    id: row.id,
    name: row.name,
    category: row.category as RoomCategory,
    description: row.description,
    roomsCount: row.rooms_count,
    capacity: row.capacity,
    area: row.area,
    features: row.features,
    photos: photos.filter(photo => photo.room_id === row.id).map(photo => describePhoto(photo.id)),
    pricePerNight: buildMoney(row.price_per_night),
    nights,
    total: buildMoney(computeStayPrice(row.price_per_night, nights)),
  }));
}

/**
 * A page of the rooms free for the stay: one that holds the guests and has no active booking
 * overlapping it, cheapest first. "Today" is the hotel's own (BKG-INV-004).
 */
export async function searchFreeRooms(
  deps: Deps,
  hotelId: string,
  query: FreeRoomsQuery & { exceptBookingId?: string }
): Promise<Page<RoomOffer>> {
  const hotel = await readLiveHotel(deps.db, hotelId);
  checkStay(deps.clock.today(hotel.time_zone), query.checkIn, query.checkOut);
  const filter: FreeRoomFilter = {
    hotelId: hotel.id,
    stay: buildStayRange(query.checkIn, query.checkOut),
    guests: query.guests,
    ...(query.exceptBookingId ? { exceptBookingId: query.exceptBookingId } : {}),
    ...(query.rooms ? { rooms: parseRoomsBucket(query.rooms) } : {}),
    ...(query.category ? { category: query.category } : {}),
  };
  const nights = countNights(query.checkIn, query.checkOut);
  return loadPage(readPageRequest(query), {
    list: async window =>
      buildOffers(deps.db, await listFreeRooms(deps.db, filter, window), nights),
    count: () => countFreeRooms(deps.db, filter),
  });
}

/** The fields of a search that only make sense together or in order are refused naming the field that is wrong (422). */
function checkSearchQuery(query: HotelSearchQuery): void {
  if (query.city !== undefined && query.hotelId !== undefined)
    throw buildFieldViolation('hotelId', CITY_AND_HOTEL);
  if (query.checkIn !== undefined && query.checkOut === undefined)
    throw buildFieldViolation('checkOut', STAY_NEEDS_CHECK_OUT, RuleId.BkgInv003);
  if (query.checkOut !== undefined && query.checkIn === undefined)
    throw buildFieldViolation('checkIn', STAY_NEEDS_CHECK_IN, RuleId.BkgInv003);
  if (
    query.priceFrom !== undefined &&
    query.priceTo !== undefined &&
    query.priceFrom > query.priceTo
  )
    throw buildFieldViolation('priceTo', PRICE_RANGE_REVERSED);
}

/**
 * The time zones in which the stay is one the product books, among those of the hotels in question
 * (BKG-INV-003, BKG-INV-004): a hotel whose own zone makes it invalid is left out; when it is invalid
 * for every one of them the first reason is the answer (422).
 */
function pickTimeZonesOfStay(
  deps: Deps,
  zones: readonly string[],
  stay: { checkIn: string; checkOut: string }
): string[] {
  const verdicts = (zones.length ? zones : [FALLBACK_ZONE]).map(zone => ({
    zone,
    violation: findStayViolation(deps.clock.today(zone), stay),
  }));
  const valid = verdicts.filter(verdict => !verdict.violation).map(verdict => verdict.zone);
  const firstViolation = verdicts.find(verdict => verdict.violation)?.violation;
  if (!valid.length && firstViolation) throw firstViolation;
  return valid;
}

/** Why the stay is not one the product books on that day, or nothing when it is (the rule's 422, not thrown). */
function findStayViolation(
  today: string,
  stay: { checkIn: string; checkOut: string }
): RuleViolation | undefined {
  try {
    checkStay(today, stay.checkIn, stay.checkOut);
  } catch (error) {
    if (error instanceof RuleViolation) return error;
    throw error;
  }
  return undefined;
}

/** The filter of a valid query: the stay with the zones it is valid in. */
async function buildCatalogFilter(deps: Deps, query: HotelSearchQuery): Promise<CatalogFilter> {
  const { checkIn, checkOut } = query;
  const scope = { city: query.city, hotelId: query.hotelId };
  const stay =
    checkIn !== undefined && checkOut !== undefined
      ? {
          range: buildStayRange(checkIn, checkOut),
          timeZones: pickTimeZonesOfStay(deps, await listTimeZones(deps.db, scope), {
            checkIn,
            checkOut,
          }),
        }
      : undefined;
  return {
    ...scope,
    guests: query.guests,
    stay,
    priceFrom: query.priceFrom,
    priceTo: query.priceTo,
    amenities: query.amenities,
  };
}

/**
 * A page of the hotels of a city with a room free for the stay and the party, by name, then by id; the
 * stay of the booking being changed does not hold a room (BKG-LC-002). The stay is checked in each
 * hotel's own zone (BKG-INV-003, BKG-INV-004).
 */
export async function listHotelOptions(
  deps: Deps,
  query: {
    city: string;
    checkIn: string;
    checkOut: string;
    guests: number;
    page?: number;
    size?: number;
  },
  exceptBookingId: string
): Promise<Page<HotelOption>> {
  const filter = { ...(await buildCatalogFilter(deps, query)), exceptBookingId };
  return loadPage(readPageRequest(query), {
    list: async window =>
      (await listHotelOptionRows(deps.db, filter, window)).map(row => ({
        id: row.id,
        name: row.name,
        city: row.city,
        timeZone: row.time_zone,
      })),
    count: () => countCatalogRows(deps.db, filter),
  });
}

/** The last 30 days up to now: the bookings made in it make a hotel popular (BKG-HOME-001). */
function buildPopularityWindow(deps: Deps) {
  const until = deps.clock.now();
  return { since: new Date(until.getTime() - POPULARITY_DAYS * MS_PER_DAY), until };
}

/** The cards of a page: the cover and the score of each hotel are read for all of them at once. */
async function buildCards(db: Executor, rows: CatalogRow[]): Promise<HotelCard[]> {
  const hotelIds = rows.map(row => row.id);
  const [covers, scores] = await Promise.all([
    listCoverPhotoIds(db, hotelIds),
    listScores(db, hotelIds),
  ]);
  return rows.map(row => {
    const cover = covers.find(photo => photo.hotel_id === row.id);
    const score = scores.find(found => found.hotel_id === row.id);
    return {
      id: row.id,
      name: row.name,
      city: row.city,
      country: row.country,
      stars: row.stars,
      ...(cover ? { photo: describePhoto(cover.id) } : {}),
      amenities: row.amenities.slice(0, CARD_AMENITIES) as Amenity[],
      priceFrom: buildMoney(row.price_from),
      ...buildScore(score ?? NO_SCORE),
    };
  });
}

/**
 * A page of the hotels that can be booked, filtered and sorted (BKG-RES-002): a hotel is listed when one
 * of its rooms holds the party and is free for the stay, its price from being the cheapest of them.
 */
export async function searchHotels(deps: Deps, query: HotelSearchQuery): Promise<Page<HotelCard>> {
  checkSearchQuery(query);
  const filter = await buildCatalogFilter(deps, query);
  const popularity = buildPopularityWindow(deps);
  const sort = query.sort ?? HotelSort.PopularityDesc;
  const request = readPageRequest({
    page: query.page,
    size: query.size ?? PRODUCT_CONFIG.domain.pages.hotels,
  });
  return loadPage(request, {
    list: async window =>
      buildCards(deps.db, await listCatalogRows(deps.db, filter, { sort, popularity, window })),
    count: () => countCatalogRows(deps.db, filter),
  });
}

/** A page of the destinations to choose from: the cities, then the hotels, of hotels that have a room. */
export async function listDestinations(
  deps: Deps,
  query: DestinationQuery
): Promise<Page<Destination>> {
  const text = query.query ?? '';
  return loadPage(readPageRequest(query), {
    list: async window =>
      (await listDestinationRows(deps.db, text, window)).map(row => ({
        kind: row.kind,
        name: row.name,
        city: row.city,
        ...(row.hotel_id === null ? {} : { hotelId: row.hotel_id }),
      })),
    count: () => countDestinationRows(deps.db, text),
  });
}

/**
 * The most popular hotels with the rooms free tonight, "tonight" being the night of the hotel's own
 * today (BKG-HOME-001, BKG-INV-004): a room whose booking checks out today is free.
 */
export async function listPopularHotels(
  deps: Deps,
  query: PopularQuery
): Promise<PopularHotelList> {
  const limit = query.limit ?? PRODUCT_CONFIG.domain.pages.popularHotels;
  const rows = await listPopularRows(deps.db, buildPopularityWindow(deps), limit);
  const [covers, freeCounts] = await Promise.all([
    listCoverPhotoIds(
      deps.db,
      rows.map(row => row.id)
    ),
    Promise.all(rows.map(row => countRoomsFreeTonight(deps, row))),
  ]);
  return {
    items: rows.map((row, index) => {
      const cover = covers.find(photo => photo.hotel_id === row.id);
      return {
        id: row.id,
        name: row.name,
        city: row.city,
        stars: row.stars,
        ...(cover ? { photo: describePhoto(cover.id) } : {}),
        freeRoomsTonight: freeCounts[index] ?? 0,
      };
    }),
  };
}

/** The rooms of the hotel with no active booking overlapping `[today, today + 1)` in its time zone. */
function countRoomsFreeTonight(deps: Deps, hotel: PopularRow): Promise<number> {
  return countFreeRooms(deps.db, {
    hotelId: hotel.id,
    stay: buildNightRange(deps.clock.today(hotel.time_zone)),
  });
}
