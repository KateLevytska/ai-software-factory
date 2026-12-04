import { expect, type APIRequestContext, type APIResponse } from '@playwright/test';
import { AccountRole, type Made } from './accounts.ts';
import { buildStay, type Stay } from './dates.ts';
import {
  buildRoomSave,
  createOwnedHotel,
  createRoom,
  sendRoomUpdate,
  type AdminHotel,
  type AdminRoom,
  type Caller,
  type HotelSave,
  type RoomSave,
} from './hotels.ts';
import { buildPhone, StoredStatus } from './free-rooms.ts';
import { buildOptionalBearer, hasStatus, HttpStatus, readProblem } from './http.ts';
import { createSignedInUser, type SignedInCustomer } from './profile.ts';
import { RuleId } from './rule-id.ts';

/** The zone the hotels of these tests are in unless a test names another. */
export const BOOKING_TIME_ZONE = 'Europe/Berlin';

/** Where the booking's hotel and room are, as the booking shows them (contract `Booking`). */
export interface BookingView {
  id: string;
  hotel: {
    id: string;
    name: string;
    city: string;
    country: string;
    timeZone: string;
    checkInTime: string;
    deleted: boolean;
  };
  room: { id: string; name: string; category: string };
  checkIn: string;
  checkOut: string;
  nights: number;
  guests: number;
  status: string;
  price: { amount: number; currency: string };
  createdAt: string;
  rejectionReason: string | null;
  hasReview: boolean;
  canChange: boolean;
  canCancel: boolean;
  canReview: boolean;
}

/** The body of POST /bookings (contract `BookingCreate`). */
export interface BookingBody extends Stay {
  roomId: string;
  guests: number;
  phone?: string;
}

/** A hotel with one room a test books, in the zone the test chose. */
export interface BookableRoom {
  hotel: AdminHotel;
  room: AdminRoom;
}

/** The hotel and the room a test makes: the hotel's own fields and the room's. */
export interface BookableRoomOptions {
  hotel?: Partial<HotelSave>;
  room?: Partial<RoomSave>;
}

/** What test support needs to store a booking of any state (contract `TestBookingCreate`, for a customer). */
export interface StoredBookingBody extends Stay {
  roomId: string;
  customerId: string;
  guests: number;
  status: StoredStatus;
  rejectionReason?: string;
}

/**
 * A race of requests for overlapping stays: exactly one is created and every other is refused
 * with a conflict naming BKG-INV-001 (statuses sort with the created one first).
 */
export async function expectOneCreatedRestRefused(responses: APIResponse[]): Promise<void> {
  const conflicts = responses.length - 1;
  expect(responses.map(response => response.status()).sort()).toEqual([
    HttpStatus.Created,
    ...Array.from({ length: conflicts }, () => HttpStatus.Conflict),
  ]);
  const refused = responses.find(response => hasStatus(response, HttpStatus.Conflict));
  expect((await readProblem(refused!)).rule).toBe(RuleId.BkgInv001);
}

/** The body of a booking of a room for a stay; `overrides` change what a test is about. */
export function buildBookingBody(
  roomId: string,
  stay: Stay,
  overrides: Partial<BookingBody> = {}
): BookingBody {
  return { roomId, guests: 1, ...stay, ...overrides };
}

/** A customer with a phone in the account, made by test support (cleaned up with `made`). */
export async function createCustomerWithPhone(
  api: APIRequestContext,
  made: Made,
  phone: string = buildPhone()
): Promise<SignedInCustomer & { phone: string }> {
  const { user, token } = await createSignedInUser(api, made, {
    role: AccountRole.Customer,
    phone,
  });
  return { user, accessToken: token, phone };
}

/** A hotel and a room in it as the admin adds them, both removed with the test's data. */
export async function createBookableRoom(
  admin: Caller,
  made: Made,
  options: BookableRoomOptions = {}
): Promise<BookableRoom> {
  const hotel = await createOwnedHotel(admin, made, {
    timeZone: BOOKING_TIME_ZONE,
    ...options.hotel,
  });
  const room = await createRoom(admin, hotel.id, options.room);
  return { hotel, room };
}

/** POST /bookings with any body, answered as it is; no token sends no session. */
export async function sendBookingCreate(
  api: APIRequestContext,
  token: string | undefined,
  data: unknown
): Promise<APIResponse> {
  return api.post('bookings', { headers: buildOptionalBearer(token), data });
}

/** GET /bookings/{id}, answered as it is; no token sends no session. */
export async function sendBookingRead(
  api: APIRequestContext,
  token: string | undefined,
  bookingId: string
): Promise<APIResponse> {
  return api.get(`bookings/${bookingId}`, { headers: buildOptionalBearer(token) });
}

/** Books as the customer does and checks it was accepted (201): the setup of a test about something else. */
export async function createBooking(
  api: APIRequestContext,
  token: string,
  data: BookingBody
): Promise<BookingView> {
  const response = await sendBookingCreate(api, token, data);
  if (!hasStatus(response, HttpStatus.Created))
    throw new Error(`POST /bookings answered ${response.status()}: ${await response.text()}`);
  return (await response.json()) as BookingView;
}

/** The booking as its customer reads it: asserts nothing, throws with the body when it was not answered 200. */
export async function readBooking(
  api: APIRequestContext,
  token: string,
  bookingId: string
): Promise<BookingView> {
  const response = await sendBookingRead(api, token, bookingId);
  if (!hasStatus(response, HttpStatus.Ok))
    throw new Error(`GET /bookings/{id} answered ${response.status()}: ${await response.text()}`);
  return (await response.json()) as BookingView;
}

/** Stores a booking of any dates and state through test support (no event): the state a test starts from. */
export async function createStoredBooking(
  api: APIRequestContext,
  data: StoredBookingBody
): Promise<{ id: string; status: string }> {
  const response = await api.post('test/bookings', { data });
  if (!hasStatus(response, HttpStatus.Created))
    throw new Error(`POST /test/bookings answered ${response.status()}: ${await response.text()}`);
  return (await response.json()) as { id: string; status: string };
}

/** Changes the room's price per night as the admin does and checks it was saved (200). */
export async function changeRoomPrice(
  admin: Caller,
  room: AdminRoom,
  pricePerNight: number
): Promise<void> {
  const response = await sendRoomUpdate(
    admin,
    room.id,
    buildRoomSave({
      name: room.name,
      category: room.category,
      capacity: room.capacity,
      pricePerNight,
    })
  );
  if (!hasStatus(response, HttpStatus.Ok))
    throw new Error(
      `PUT /admin/rooms/{id} answered ${response.status()}: ${await response.text()}`
    );
}

/** A stay that starts `fromToday` days after today in the hotel's own zone and lasts `nights` nights. */
export function buildHotelStay(hotel: AdminHotel, fromToday: number, nights: number): Stay {
  return buildStay({ timeZone: hotel.timeZone, fromToday, nights });
}

/** The length of the stays of tests that are not about the length. */
export const DEFAULT_NIGHTS = 2;

/** A zone ahead of UTC by 14 hours and one behind by 11: whatever the hour in UTC, one of them is on another calendar day. */
export const EASTERN_ZONE = 'Pacific/Kiritimati';
export const WESTERN_ZONE = 'Pacific/Pago_Pago';

/** The booking an answer carries (its status is asserted by the test that asked). */
export async function readBookingBody(response: APIResponse): Promise<BookingView> {
  return (await response.json()) as BookingView;
}
