// The public catalog (BKG-HOME-001, BKG-RES-001, BKG-RES-002): reads only, never a write.
import type { Deps } from '../../core/deps.ts';
import { countNights } from '../../core/dates.ts';
import { FieldViolation, NotFound } from '../../core/errors.ts';
import { buildFileUrl } from '../../core/file-url.ts';
import { NOT_FOUND_TEXTS, type Amenity } from '../../core/hotel.ts';
import { formatMoney, computeTotal } from '../../core/money.ts';
import { PRODUCT_CONFIG } from '../../core/product.config.ts';
import type { RoomOffer } from '../../core/room-offer.ts';
import { RuleId } from '../../core/rule-id.ts';
import { checkStay, EARLIEST_ZONE, readOptionalStay, type Stay } from '../../core/stay.ts';
import {
  findHotel,
  HotelOrder,
  listBookableHotelNames,
  listCategories,
  listFreeRooms,
  listHotelCards,
  listHotelPhotoKeys,
  listPopularHotels,
  listRoomPhotoKeys,
  type HotelCardRow,
  type RoomRow,
} from './repository.ts';
import {
  HotelSort,
  ROOMS_OPEN_ENDED,
  type Destinations,
  type HotelDetails,
  type HotelListItem,
  type HotelPage,
  type HotelsQuery,
  type PopularHotel,
  type RoomOffers,
  type RoomOffersQuery,
} from './schemas.ts';

const { currency } = PRODUCT_CONFIG.identity;
/** A card shows at most two amenities (BKG-RES-002). */
const CARD_AMENITIES = 2;
/** The hotels a change form offers in one city at most. */
const MAX_CHOICES = 100;

const SORTS: Readonly<Record<HotelSort, { order: HotelOrder; descending: boolean }>> = {
  [HotelSort.PopularityDesc]: { order: HotelOrder.Popularity, descending: true },
  [HotelSort.PopularityAsc]: { order: HotelOrder.Popularity, descending: false },
  [HotelSort.PriceAsc]: { order: HotelOrder.Price, descending: false },
  [HotelSort.PriceDesc]: { order: HotelOrder.Price, descending: true },
};

const TEXTS = {
  oneDestination: 'Choose a city or a hotel, not both.',
  priceRange: 'The lowest price cannot be higher than the highest.',
} as const;

const toScore = (score: string | null): number | null => (score === null ? null : Number(score));
const toRatingCount = (count: string): number | null => (Number(count) > 0 ? Number(count) : null);

function checkHotelsQuery(deps: Deps, query: HotelsQuery): Stay | undefined {
  if (query.city && query.hotelId) throw new FieldViolation('hotelId', TEXTS.oneDestination);
  if (query.priceMin && query.priceMax && Number(query.priceMin) > Number(query.priceMax))
    throw new FieldViolation('priceMax', TEXTS.priceRange);
  const stay = readOptionalStay(query, RuleId.BkgInv003);
  if (stay) checkStay(stay, deps.clock.getToday(EARLIEST_ZONE));
  return stay;
}

function toListItem(deps: Deps, row: HotelCardRow): HotelListItem {
  return {
    id: row.id,
    name: row.name,
    city: row.city,
    country: row.country,
    stars: row.stars,
    coverPhotoUrl: row.cover_key ? buildFileUrl(deps.config.publicUrl, row.cover_key) : null,
    score: toScore(row.score),
    reviewCount: toRatingCount(row.rating_count),
    amenities: row.amenities.slice(0, CARD_AMENITIES) as Amenity[],
    priceFrom: formatMoney(row.price_from ?? '0'),
    currency,
  };
}

/** The bookable hotels the search keeps, in pages (BKG-RES-002). */
export async function listHotels(deps: Deps, query: HotelsQuery): Promise<HotelPage> {
  const stay = checkHotelsQuery(deps, query);
  const { rows, total } = await listHotelCards(deps.db, {
    filters: {
      city: query.city,
      hotelId: query.hotelId,
      stay,
      guests: query.guests,
      amenities: query.amenities,
    },
    priceMin: query.priceMin,
    priceMax: query.priceMax,
    ...SORTS[query.sort],
    page: query.page,
    size: query.size,
    now: deps.clock.getNow(),
  });
  return {
    items: rows.map(row => toListItem(deps, row)),
    total,
    page: query.page,
    size: query.size,
  };
}

export async function listDestinations(deps: Deps): Promise<Destinations> {
  const hotels = await listBookableHotelNames(deps.db);
  const cities = [...new Set(hotels.map(hotel => hotel.city))].sort((left, right) =>
    left.localeCompare(right, PRODUCT_CONFIG.identity.locale)
  );
  return { cities, hotels };
}

export async function listPopular(deps: Deps, limit: number): Promise<PopularHotel[]> {
  const rows = await listPopularHotels(deps.db, limit, deps.clock.getNow());
  return rows.map(row => ({
    id: row.id,
    name: row.name,
    city: row.city,
    stars: row.stars,
    photoUrl: row.cover_key ? buildFileUrl(deps.config.publicUrl, row.cover_key) : null,
    freeRoomsTonight: Number(row.free_rooms),
  }));
}

export async function readHotel(deps: Deps, id: string): Promise<HotelDetails> {
  const hotel = await findHotel(deps.db, id);
  if (!hotel) throw new NotFound(NOT_FOUND_TEXTS.hotel, RuleId.BkgRes001);
  const photos = await listHotelPhotoKeys(deps.db, id);
  return {
    id: hotel.id,
    name: hotel.name,
    city: hotel.city,
    country: hotel.country,
    stars: hotel.stars,
    description: hotel.description,
    amenities: hotel.amenities as Amenity[],
    photos: photos.map(key => buildFileUrl(deps.config.publicUrl, key)),
    timeZone: hotel.time_zone,
    mapLink: hotel.map_link,
    latitude: hotel.latitude,
    longitude: hotel.longitude,
    score: toScore(hotel.score),
    reviewCount: toRatingCount(hotel.rating_count),
  };
}

/** The hotel's time zone, checked to exist: a stay is the hotel's own dates (BKG-INV-004). */
async function readHotelZone(deps: Deps, hotelId: string): Promise<string> {
  const hotel = await findHotel(deps.db, hotelId);
  if (!hotel) throw new NotFound(NOT_FOUND_TEXTS.hotel, RuleId.BkgRes001);
  return hotel.time_zone;
}

async function toOffers(deps: Deps, rooms: RoomRow[], stay: Stay): Promise<RoomOffer[]> {
  const photos = await listRoomPhotoKeys(
    deps.db,
    rooms.map(room => room.id)
  );
  const nights = countNights(stay.checkIn, stay.checkOut);
  return rooms.map(room => ({
    roomId: room.id,
    hotelId: room.hotel_id,
    name: room.name,
    category: room.category,
    description: room.description,
    rooms: room.rooms,
    capacity: room.capacity,
    areaM2: room.size_m2,
    features: room.features as RoomOffer['features'],
    photos: (photos.get(room.id) ?? []).map(key => buildFileUrl(deps.config.publicUrl, key)),
    pricePerNight: formatMoney(room.price_per_night),
    nights,
    totalPrice: computeTotal(room.price_per_night, nights),
    currency,
  }));
}

export interface FreeRoomSearch {
  readonly hotelId: string;
  readonly stay: Stay;
  readonly guests: number;
  /** The booking being changed: its own nights count as free (BKG-LC-002). */
  readonly excludeBookingId?: string;
}

/** The hotel's free rooms for a stay checked in the hotel's zone (used by bookings and the desk). */
export async function listFreeRoomOffers(deps: Deps, search: FreeRoomSearch): Promise<RoomOffer[]> {
  checkStay(search.stay, deps.clock.getToday(await readHotelZone(deps, search.hotelId)));
  const rooms = await listFreeRooms(deps.db, { ...search, roomsOpenEnded: ROOMS_OPEN_ENDED });
  return toOffers(deps, rooms, search.stay);
}

/** The hotel page's search of its free rooms (BKG-RES-001). */
export async function searchRoomOffers(
  deps: Deps,
  hotelId: string,
  query: RoomOffersQuery
): Promise<RoomOffers> {
  const stay = { checkIn: query.checkIn, checkOut: query.checkOut };
  checkStay(stay, deps.clock.getToday(await readHotelZone(deps, hotelId)));
  const rooms = await listFreeRooms(deps.db, {
    hotelId,
    stay,
    guests: query.guests,
    rooms: query.rooms,
    roomsOpenEnded: ROOMS_OPEN_ENDED,
    category: query.category,
  });
  const [items, categories] = await Promise.all([
    toOffers(deps, rooms, stay),
    listCategories(deps.db, hotelId),
  ]);
  return { items, categories };
}

/** Hotels a change may move a booking to: free rooms for the stay, its own nights free (BKG-LC-002). */
export async function listHotelChoices(
  deps: Deps,
  search: { city: string; stay: Stay; guests: number; excludeBookingId: string }
): Promise<{ id: string; name: string; city: string }[]> {
  checkStay(search.stay, deps.clock.getToday(EARLIEST_ZONE));
  const { rows } = await listHotelCards(deps.db, {
    filters: search,
    ...SORTS[HotelSort.PopularityDesc],
    page: 0,
    size: MAX_CHOICES,
    now: deps.clock.getNow(),
  });
  return rows.map(row => ({ id: row.id, name: row.name, city: row.city }));
}
