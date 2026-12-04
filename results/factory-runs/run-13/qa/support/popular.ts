import type { APIRequestContext, APIResponse } from '@playwright/test';
import { hasStatus, HttpStatus } from './http.ts';
import { buildStay } from './dates.ts';
import { createTestBooking, StoredStatus } from './free-rooms.ts';
import {
  createOwnedHotel,
  createRoom,
  sendHotelUpdate,
  type AdminHotel,
  type Caller,
  type HotelSave,
} from './hotels.ts';
import type { Made } from './accounts.ts';
import type { Photo } from './hotels.ts';

const DAYS_STEP_BETWEEN_STAYS = 3;
const FIRST_STAY_FROM_TODAY = 40;
const REJECTION_REASON = 'QA: no room for the dates';

/** A card of the start page (contract `PopularHotel`). */
export interface PopularHotel {
  id: string;
  name: string;
  city: string;
  stars: number;
  photo?: Photo | null;
  freeRoomsTonight: number;
}

export interface PopularList {
  items: PopularHotel[];
}

/** GET /hotels/popular without a session, answered as it is. */
export async function sendPopularHotels(
  api: APIRequestContext,
  query: Record<string, string | number> = {}
): Promise<APIResponse> {
  return api.get('hotels/popular', { params: query });
}

/** The ids of the cards of a list, in the order the list shows them. */
function listPopularIds(list: PopularList): string[] {
  return list.items.map(item => item.id);
}

/** The ids of the cards that are among `ids`, in the order of the list: what a test of its own hotels reads from a shared ranking. */
export function pickOwnIds(list: PopularList, ids: string[]): string[] {
  return listPopularIds(list).filter(id => ids.includes(id));
}

export interface HotelWithBookings {
  hotel: AdminHotel;
  roomId: string;
}

/** What a test's hotel is: how it differs from a valid default, and the bookings it holds. */
export interface BookingsOfHotel {
  count: number;
  hotel?: Partial<HotelSave>;
  status?: StoredStatus;
  createdAt?: string;
  /** The first stay starts this many days after today (negative: a stay that is already over). */
  firstStayFromToday?: number;
}

/**
 * A hotel and one room as the admin adds them, with `count` stored bookings of it far ahead
 * (one after the other, never overlapping), made now unless `createdAt` says when.
 */
export async function createHotelWithBookings(
  admin: Caller,
  made: Made,
  options: BookingsOfHotel
): Promise<HotelWithBookings> {
  const hotel = await createOwnedHotel(admin, made, options.hotel);
  const room = await createRoom(admin, hotel.id);
  const status = options.status ?? StoredStatus.Confirmed;
  for (let index = 0; index < options.count; index++) {
    const stay = buildStay({
      timeZone: hotel.timeZone,
      fromToday:
        (options.firstStayFromToday ?? FIRST_STAY_FROM_TODAY) + index * DAYS_STEP_BETWEEN_STAYS,
      nights: 2,
    });
    await createTestBooking(admin.api, room.id, {
      ...stay,
      status,
      createdAt: options.createdAt,
      ...(status === StoredStatus.Rejected ? { rejectionReason: REJECTION_REASON } : {}),
    });
  }
  return { hotel, roomId: room.id };
}

/** The biggest list the start page asks for (contract: `limit` 1–12). */
export const MAX_POPULAR_LIMIT = 12;

/** What the list answered: the response (its status is the test's to assert) and the list it carries, empty unless 200. */
export interface FetchedPopular {
  response: APIResponse;
  list: PopularList;
}

/** The list as the start page reads it, at the biggest limit. */
export async function fetchPopularList(api: APIRequestContext): Promise<FetchedPopular> {
  const response = await sendPopularHotels(api, { limit: MAX_POPULAR_LIMIT });
  const list = hasStatus(response, HttpStatus.Ok)
    ? ((await response.json()) as PopularList)
    : { items: [] };
  return { response, list };
}

/** The card of a hotel on the list; empty when the list does not carry the hotel, so that its assertions fail. */
export async function fetchPopularCard(
  api: APIRequestContext,
  hotelId: string
): Promise<{ response: APIResponse; card: Partial<PopularHotel> }> {
  const { response, list } = await fetchPopularList(api);
  return { response, card: list.items.find(item => item.id === hotelId) ?? {} };
}

/** Gives a hotel another name as the admin does (every other field as it is) and checks it was saved (200). */
export async function renameHotel(admin: Caller, hotel: AdminHotel, name: string): Promise<void> {
  const { id, receptionists, photos, ...fields } = hotel;
  const body: HotelSave = {
    name,
    city: fields.city,
    country: fields.country,
    stars: fields.stars,
    description: fields.description,
    amenities: fields.amenities,
    timeZone: fields.timeZone,
    checkInTime: fields.checkInTime,
    mapLink: fields.mapLink,
    receptionistIds: receptionists.map(receptionist => receptionist.id),
    photoIds: photos.map(photo => photo.id),
  };
  const response = await sendHotelUpdate(admin.api, { token: admin.token, hotelId: id }, body);
  if (!hasStatus(response, HttpStatus.Ok))
    throw new Error(
      `PUT /admin/hotels/${id} answered ${response.status()}: ${await response.text()}`
    );
}
