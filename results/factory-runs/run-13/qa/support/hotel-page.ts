import { randomUUID } from 'node:crypto';
import type { Made } from './accounts.ts';
import { buildAreaText, buildRoomsFieldText } from './admin-rooms-texts.ts';
import { buildGuestsText } from './reception-texts.ts';
import { buildStay, type Stay } from './dates.ts';
import {
  createOwnedHotel,
  createRoom,
  RoomCategory,
  type AdminHotel,
  type AdminRoom,
  type Caller,
  type HotelSave,
  type RoomSave,
} from './hotels.ts';
import { buildPhoto, createPhoto, PhotoFormat } from './photos.ts';
import { SearchParam } from './hotel-page-texts.ts';
import type { SearchQuery } from './free-rooms.ts';

const SHOWCASE_PHOTOS = 3;
const SHOWCASE_STARS = 4;
const SHOWCASE_FROM_TODAY = 30;
/** The nights of the showcase stay and the guests a search of it names. */
export const SHOWCASE_NIGHTS = 2;
export const SEARCH_GUESTS = 2;
const NAME_TOKEN_LENGTH = 8;

/** The facts line of a card: the rooms, the guests and the area, as «1 кімната · 2 гості · 25 м²». */
function buildFacts(rooms: number, guests: number, area: number): string {
  return [buildRoomsFieldText(rooms), buildGuestsText(guests), buildAreaText(area)].join(' · ');
}

/** The three rooms of the showcase hotel, cheapest first: what each card must show. */
export interface ShowcaseRoom {
  room: AdminRoom;
  facts: string;
  night: number;
}

/** A hotel with three photos, two amenities and three rooms (a suite, then two doubles of one price), and a stay to search. */
export interface Showcase {
  hotel: AdminHotel;
  suite: ShowcaseRoom;
  doubleAlpha: ShowcaseRoom;
  doubleBeta: ShowcaseRoom;
  stay: Stay;
}

const SUITE_NIGHT = 900;
const DOUBLE_NIGHT = 1500;
const SUITE_CAPACITY = 4;
/** One guest more than the largest room of the showcase holds: no room is free for them. */
export const NO_ROOM_GUESTS = SUITE_CAPACITY + 1;
const SUITE_ROOMS = 3;
const SUITE_AREA = 40;
const DOUBLE_AREA = 25;
const DOUBLE_CAPACITY = 2;
const FEATURES = ['wifi', 'breakfast'];

/** Who adds the records of a test: the admin as the caller and the test's `made` (its cleanup removes them). */
interface Owner {
  admin: Caller;
  made: Made;
}

/** Uploads `count` photos as the admin does and returns their ids (a photo belongs to one record, so each record gets its own). */
async function createPhotoIds(owner: Owner, count: number): Promise<string[]> {
  const ids: string[] = [];
  for (let index = 0; index < count; index += 1) {
    const photo = await createPhoto(
      owner.admin.api,
      { token: owner.admin.token ?? '', made: owner.made },
      buildPhoto(PhotoFormat.Png)
    );
    ids.push(photo.id);
  }
  return ids;
}

/** A hotel with `photoCount` new photos; `overrides` change what a test is about. */
export async function createHotelWithNewPhotos(
  owner: Owner,
  photoCount: number,
  overrides: Partial<HotelSave> = {}
): Promise<AdminHotel> {
  const photoIds = await createPhotoIds(owner, photoCount);
  return createOwnedHotel(owner.admin, owner.made, { photoIds, ...overrides });
}

/** A room of a hotel with `photoCount` new photos. */
async function createRoomWithPhotos(
  owner: Owner,
  target: { hotelId: string; photoCount: number },
  overrides: Partial<RoomSave> = {}
): Promise<AdminRoom> {
  const photoIds = await createPhotoIds(owner, target.photoCount);
  return createRoom(owner.admin, target.hotelId, { photoIds, ...overrides });
}

/** The three rooms and the hotel of the showcase, as the admin adds them (removed with the test's data). */
export async function createShowcase(owner: Owner): Promise<Showcase> {
  const hotel = await createHotelWithNewPhotos(owner, SHOWCASE_PHOTOS, {
    stars: SHOWCASE_STARS,
    amenities: ['wifi', 'pool'],
    description: `QA description ${randomUUID().slice(0, NAME_TOKEN_LENGTH)}`,
  });
  const token = randomUUID().slice(0, NAME_TOKEN_LENGTH);
  const suite = await createRoomWithPhotos(
    owner,
    { hotelId: hotel.id, photoCount: 1 },
    {
      name: `QA ${token} Suite`,
      category: RoomCategory.Suite,
      roomsCount: SUITE_ROOMS,
      capacity: SUITE_CAPACITY,
      area: SUITE_AREA,
      pricePerNight: SUITE_NIGHT,
      features: FEATURES,
    }
  );
  const createDouble = (label: string): Promise<AdminRoom> =>
    createRoom(owner.admin, hotel.id, {
      name: `QA ${token} ${label}`,
      category: RoomCategory.Double,
      roomsCount: 1,
      capacity: DOUBLE_CAPACITY,
      area: DOUBLE_AREA,
      pricePerNight: DOUBLE_NIGHT,
      features: FEATURES,
    });
  const doubleBeta = await createDouble('Beta');
  const doubleAlpha = await createDouble('Alpha');
  return {
    hotel,
    suite: {
      room: suite,
      facts: buildFacts(SUITE_ROOMS, SUITE_CAPACITY, SUITE_AREA),
      night: SUITE_NIGHT,
    },
    doubleAlpha: {
      room: doubleAlpha,
      facts: buildFacts(1, DOUBLE_CAPACITY, DOUBLE_AREA),
      night: DOUBLE_NIGHT,
    },
    doubleBeta: {
      room: doubleBeta,
      facts: buildFacts(1, DOUBLE_CAPACITY, DOUBLE_AREA),
      night: DOUBLE_NIGHT,
    },
    stay: buildStay({
      timeZone: hotel.timeZone,
      fromToday: SHOWCASE_FROM_TODAY,
      nights: SHOWCASE_NIGHTS,
    }),
  };
}

/** The address of a hotel's page with the stay and the filters in its query. */
export function buildHotelAddress(hotelId: string, search: Partial<SearchQuery> = {}): string {
  const params = new URLSearchParams();
  const entries: [SearchParam, string | number | undefined][] = [
    [SearchParam.CheckIn, search.checkIn],
    [SearchParam.CheckOut, search.checkOut],
    [SearchParam.Guests, search.guests],
    [SearchParam.Rooms, search.rooms],
    [SearchParam.Category, search.category],
  ];
  for (const [key, value] of entries) if (value !== undefined) params.set(key, String(value));
  const query = params.toString();
  return query ? `hotels/${hotelId}?${query}` : `hotels/${hotelId}`;
}
