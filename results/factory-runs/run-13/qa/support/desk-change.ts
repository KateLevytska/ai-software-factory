import { expect, type APIRequestContext, type APIResponse } from '@playwright/test';
import type { Made } from './accounts.ts';
import { buildChangeBody, type ChangeQuery } from './booking-change.ts';
import { buildBookingBody, buildHotelStay } from './bookings.ts';
import {
  createStayOfNewCustomer,
  expectDeskBooking,
  type DeskBooking,
  type FrontDesk,
} from './desk.ts';
import { createStayInState } from './desk-answers.ts';
import { StoredStatus, type OfferPage } from './free-rooms.ts';
import { createRoom, type AdminRoom, type Caller } from './hotels.ts';
import { buildBearer, hasStatus, HttpStatus } from './http.ts';

/** PUT /desk/bookings/{id} with any body, answered as it is; no token sends no session. */
export async function sendDeskChange(
  api: APIRequestContext,
  call: { token: string | undefined; bookingId: string },
  data: unknown
): Promise<APIResponse> {
  return api.put(`desk/bookings/${call.bookingId}`, {
    headers: call.token ? buildBearer(call.token) : {},
    data,
  });
}

/** POST /desk/bookings/{id}/cancel, answered as it is; no token sends no session. */
export async function sendDeskCancel(
  api: APIRequestContext,
  call: { token: string | undefined; bookingId: string }
): Promise<APIResponse> {
  return api.post(`desk/bookings/${call.bookingId}/cancel`, {
    headers: call.token ? buildBearer(call.token) : {},
  });
}

/** GET /desk/bookings/{id}/available-rooms with a query, answered as it is; no token sends no session. */
export async function sendDeskRooms(
  api: APIRequestContext,
  call: { token: string | undefined; bookingId: string },
  query: ChangeQuery
): Promise<APIResponse> {
  return api.get(`desk/bookings/${call.bookingId}/available-rooms`, {
    headers: call.token ? buildBearer(call.token) : {},
    params: query,
  });
}

/** The change a test asks for: a room (the desk's own by default), the days from the hotel's today, the nights and the guests. */
export interface DeskChange {
  roomId?: string;
  fromToday: number;
  nights: number;
  guests?: number;
}

/** The body of a desk change of the desk's hotel. */
export function buildDeskChange(desk: FrontDesk, change: DeskChange) {
  const stay = buildHotelStay(desk.hotel, change.fromToday, change.nights);
  const overrides = change.guests === undefined ? {} : { guests: change.guests };
  return buildChangeBody(buildBookingBody(change.roomId ?? desk.room.id, stay, overrides));
}

/** The part of a desk booking a change or a cancellation may touch. */
function pickDeskState(booking: DeskBooking) {
  return {
    status: booking.status,
    roomId: booking.room.id,
    checkIn: booking.checkIn,
    checkOut: booking.checkOut,
    guests: booking.guests,
    price: booking.price.amount,
  };
}

/** The desk reads the booking again and it shows exactly what it showed before: a refused request changed nothing. */
export async function expectDeskUntouched(
  api: APIRequestContext,
  token: string,
  before: DeskBooking
): Promise<void> {
  expect(pickDeskState(await expectDeskBooking(api, token, before.id))).toEqual(
    pickDeskState(before)
  );
}

/** A CONFIRMED booking of the customer in the desk's hotel, as the desk reads it; its stay starts well ahead of the change window. */
export async function createConfirmedDeskBooking(
  api: APIRequestContext,
  desk: FrontDesk,
  customerId: string
): Promise<DeskBooking> {
  const id = await createStayInState(api, desk, { customerId, status: StoredStatus.Confirmed });
  return expectDeskBooking(api, desk.token, id);
}

/** A new booking of the customer changed as the desk does: the booking as it was and the answer as it is (its status is the test's to assert). */
export async function fetchDeskChange(
  api: APIRequestContext,
  desk: FrontDesk,
  who: { customerId: string; change: DeskChange }
): Promise<{ before: DeskBooking; response: APIResponse }> {
  const before = await createConfirmedDeskBooking(api, desk, who.customerId);
  const response = await sendDeskChange(
    api,
    { token: desk.token, bookingId: before.id },
    buildDeskChange(desk, who.change)
  );
  return { before, response };
}

/** The rooms the desk's form offers for a booking: the response and the page it carries (read only when the status is 200). */
export async function fetchDeskRooms(
  api: APIRequestContext,
  call: { token: string; bookingId: string },
  query: ChangeQuery
): Promise<{ response: APIResponse; page: OfferPage }> {
  const response = await sendDeskRooms(api, call, query);
  const page = hasStatus(response, HttpStatus.Ok)
    ? ((await response.json()) as OfferPage)
    : { items: [], total: 0, page: 0, size: 0 };
  return { response, page };
}

/** Days ahead the stay a change moves a booking to starts: far from the booking's own stay and from today's edge. */
export const DESK_MOVED_FROM_TODAY = 45;

/** The nights of that moved stay. */
export const DESK_MOVED_NIGHTS = 2;

/** The price per night of the room a booking is moved to. */
export const DESK_OTHER_PRICE = 700;

/** Days ahead the booking a desk change test starts, far from the change window. */
export const CHANGE_FROM_TODAY = 10;

/** Days ahead the stay a change moves it to starts, and its nights. */
export const CHANGE_MOVED_FROM_TODAY = 14;
export const CHANGE_NIGHTS = 2;

/** A booking of a new customer in the desk's hotel with its stay. */
export interface StayToCancel {
  id: string;
  firstName: string;
  lastName: string;
  checkIn: string;
  checkOut: string;
}

/** A booking of a new customer in the desk's hotel, and a second room of that hotel the change can move it to. */
export interface ChangeableStay extends StayToCancel {
  otherRoom: AdminRoom;
}

/** Stores a booking of a new customer in the desk's hotel for `CHANGE_NIGHTS` nights, as far ahead as a change or cancellation test needs (CONFIRMED unless `status` says). */
export async function createStayToCancel(
  visit: { api: APIRequestContext; made: Made },
  desk: FrontDesk,
  status: StoredStatus = StoredStatus.Confirmed
): Promise<StayToCancel> {
  const customer = await createStayOfNewCustomer(visit, desk, {
    status,
    fromToday: CHANGE_FROM_TODAY,
    nights: CHANGE_NIGHTS,
  });
  const { checkIn, checkOut } = buildHotelStay(desk.hotel, CHANGE_FROM_TODAY, CHANGE_NIGHTS);
  return { ...customer, checkIn, checkOut };
}

/** The same stay with a second room added to the desk's hotel. */
export async function createChangeableStay(
  visit: { api: APIRequestContext; made: Made; admin: Caller },
  desk: FrontDesk,
  status: StoredStatus = StoredStatus.Confirmed
): Promise<ChangeableStay> {
  const stay = await createStayToCancel(visit, desk, status);
  const otherRoom = await createRoom(visit.admin, desk.hotel.id);
  return { ...stay, otherRoom };
}
