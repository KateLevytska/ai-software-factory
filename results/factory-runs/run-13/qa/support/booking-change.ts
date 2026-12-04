import { expect, type APIRequestContext, type APIResponse } from '@playwright/test';
import type { Stay } from './dates.ts';
import { readBooking, type BookingBody, type BookingView } from './bookings.ts';
import type { OfferPage } from './free-rooms.ts';
import { buildOptionalBearer, hasStatus, HttpStatus, readProblem } from './http.ts';
import type { Caller, ListPage } from './hotels.ts';
import { RuleId } from './rule-id.ts';

/** A hotel the change form offers (contract `HotelOption`). */
export interface HotelOption {
  id: string;
  name: string;
  city: string;
  timeZone: string;
}

export type HotelOptionPage = ListPage<HotelOption>;

/** The query of the two lists of the change form: a stay, a party and whatever else the test sends. */
export type ChangeQuery = Record<string, string | number>;

/** The part of a booking a change or a cancellation may touch: what an untouched booking must still show. */
export interface BookingState {
  status: string;
  roomId: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  price: number;
}

/** PUT /bookings/{id} with any body, answered as it is; a caller without a token sends no session. */
export async function sendBookingChange(
  caller: Caller,
  bookingId: string,
  data: unknown
): Promise<APIResponse> {
  return caller.api.put(`bookings/${bookingId}`, {
    headers: buildOptionalBearer(caller.token),
    data,
  });
}

/** POST /bookings/{id}/cancel, answered as it is; a caller without a token sends no session. */
export async function sendBookingCancel(caller: Caller, bookingId: string): Promise<APIResponse> {
  return caller.api.post(`bookings/${bookingId}/cancel`, {
    headers: buildOptionalBearer(caller.token),
  });
}

/** GET /bookings/{id}/available-hotels with a query, answered as it is. */
export async function sendAvailableHotels(
  caller: Caller,
  bookingId: string,
  query: ChangeQuery
): Promise<APIResponse> {
  return caller.api.get(`bookings/${bookingId}/available-hotels`, {
    headers: buildOptionalBearer(caller.token),
    params: query,
  });
}

/** GET /bookings/{id}/available-rooms with a query, answered as it is. */
export async function sendAvailableRooms(
  caller: Caller,
  bookingId: string,
  query: ChangeQuery
): Promise<APIResponse> {
  return caller.api.get(`bookings/${bookingId}/available-rooms`, {
    headers: buildOptionalBearer(caller.token),
    params: query,
  });
}

/** The query of a stay and a party: the dates and guests every list of the form takes. */
export function buildStayQuery(stay: Stay, guests: number): ChangeQuery {
  return { checkIn: stay.checkIn, checkOut: stay.checkOut, guests };
}

/** What a booking shows of the part a change may touch. */
function pickBookingState(booking: BookingView): BookingState {
  return {
    status: booking.status,
    roomId: booking.room.id,
    checkIn: booking.checkIn,
    checkOut: booking.checkOut,
    guests: booking.guests,
    price: booking.price.amount,
  };
}

/** The customer reads the booking again and it shows exactly the state it showed before: a refused request changed nothing. */
export async function expectBookingUntouched(
  api: APIRequestContext,
  token: string,
  before: BookingView
): Promise<void> {
  expect(pickBookingState(await readBooking(api, token, before.id))).toEqual(
    pickBookingState(before)
  );
}

/** The body of a change: the fields of a booking body a change takes (no phone, a change has none). */
export function buildChangeBody(body: BookingBody): Omit<BookingBody, 'phone'> {
  return {
    roomId: body.roomId,
    guests: body.guests,
    checkIn: body.checkIn,
    checkOut: body.checkOut,
  };
}

/** The ids of the hotels of a page, in the order the page lists them. */
export function listHotelOptionIds(page: HotelOptionPage): string[] {
  return page.items.map(item => item.id);
}

/** The hotels the change form offers: the response and the page it carries (read only when the status is 200). */
export async function fetchHotelOptions(
  caller: Caller,
  bookingId: string,
  query: ChangeQuery
): Promise<{ response: APIResponse; page: HotelOptionPage }> {
  const response = await sendAvailableHotels(caller, bookingId, query);
  const page = hasStatus(response, HttpStatus.Ok)
    ? ((await response.json()) as HotelOptionPage)
    : { items: [], total: 0, page: 0, size: 0 };
  return { response, page };
}

/** The rooms the change form offers for a hotel: the response and the page it carries (read only when the status is 200). */
export async function fetchRoomOptions(
  caller: Caller,
  bookingId: string,
  query: ChangeQuery
): Promise<{ response: APIResponse; page: OfferPage }> {
  const response = await sendAvailableRooms(caller, bookingId, query);
  const page = hasStatus(response, HttpStatus.Ok)
    ? ((await response.json()) as OfferPage)
    : { items: [], total: 0, page: 0, size: 0 };
  return { response, page };
}

/** The room every test of the change takes: for two guests, so a third is above its capacity. */
export const CHANGE_ROOM_CAPACITY = 2;

/** Days ahead the dates a booking is moved to start: far from today's edge and from the booking's own stay. */
export const MOVED_FROM_TODAY = 45;

/** The problem of a refused party: it names BKG-INV-002 and the capacity in the message at `guests`. */
export async function expectCapacityProblem(
  response: APIResponse,
  capacity: number
): Promise<void> {
  const problem = await readProblem(response);
  expect(problem.rule).toBe(RuleId.BkgInv002);
  const message = (problem.errors ?? []).find(error => error.field === 'guests')?.message ?? '';
  expect(message).toMatch(new RegExp(`\\b${capacity}\\b`));
}

/** The UTC offsets of the eastern and the western zone of the suite (`EASTERN_ZONE`, `WESTERN_ZONE`), which keep no daylight saving. */
export const EASTERN_ZONE_OFFSET = '+14:00';
export const WESTERN_ZONE_OFFSET = '-11:00';
