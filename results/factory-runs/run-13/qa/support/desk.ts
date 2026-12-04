import { expect, type APIRequestContext, type APIResponse } from '@playwright/test';
import {
  AccountRole,
  AccountStatus,
  readSession,
  type Made,
  type Session,
  type TestUser,
} from './accounts.ts';
import { EASTERN_ZONE_OFFSET } from './booking-change.ts';
import { createStoredStay } from './booking-list.ts';
import { BOOKING_TIME_ZONE, createBookableRoom } from './bookings.ts';
import {
  addDays,
  buildInstantAfterSeconds,
  buildLocalInstant,
  buildStay,
  readTodayIn,
} from './dates.ts';
import { buildPhone, createTestBooking, StoredStatus } from './free-rooms.ts';
import {
  buildLetterToken,
  listIds,
  type AdminHotel,
  type AdminRoom,
  type Caller,
} from './hotels.ts';
import { buildBearer, HttpStatus } from './http.ts';
import { createSignedInUser } from './profile.ts';
import { PRODUCT_CONFIG } from './product.ts';

/** The actions the desk offers on a booking (contract `DeskAction`). */
export enum DeskAction {
  Confirm = 'CONFIRM',
  RequestCall = 'REQUEST_CALL',
  Reject = 'REJECT',
  Change = 'CHANGE',
  Cancel = 'CANCEL',
}

/** Whom a desk booking is for (contract `BookingGuest`). */
export interface DeskGuest {
  kind: string;
  firstName: string;
  lastName: string;
  phone: string | null;
}

/** A booking as the front desk reads it (contract `DeskBooking`). */
export interface DeskBooking {
  id: string;
  hotel: { id: string; name: string };
  room: { id: string; name: string; category: string };
  checkIn: string;
  checkOut: string;
  nights: number;
  guests: number;
  status: string;
  price: { amount: number; currency: string };
  guest: DeskGuest;
  createdAt: string;
  rejectionReason: string | null;
  actions: string[];
}

/** A page of the desk's bookings (contract `DeskBookingPage`). */
export interface DeskBookingPage {
  items: DeskBooking[];
  total: number;
  page: number;
  size: number;
}

/** The hotels a receptionist serves with their rooms (contract `DeskHotelList`). */
export interface DeskHotelList {
  items: {
    id: string;
    name: string;
    timeZone: string;
    rooms: { id: string; name: string; category: string; capacity: number }[];
  }[];
}

/** The query of GET /desk/bookings; `status` is sent once for each state. */
export interface DeskQuery {
  from?: string;
  to?: string;
  hotelId?: string;
  roomId?: string;
  status?: string[];
  guest?: string;
  page?: number;
  size?: number;
}

/** A receptionist signed in, with the one hotel they serve and its first room. */
export interface FrontDesk {
  token: string;
  /** The receptionist's own e-mail and password: what they type on the sign-in page. */
  user: TestUser;
  firstName: string;
  lastName: string;
  hotel: AdminHotel;
  room: AdminRoom;
}

/** A front desk with the session its receptionist holds: what a browser needs to be signed in as them. */
export interface BrowserDesk extends FrontDesk {
  session: Session;
}

/** What `createFrontDesk` takes besides the admin: the zone of the hotel. */
export interface FrontDeskOptions {
  timeZone?: string;
}

const DEFAULT_FIRST_NAME = 'Qa';

/** A hotel with one room, as the admin adds it, and a new active receptionist assigned to it, signed in. */
export async function createFrontDesk(
  admin: Caller,
  made: Made,
  options: FrontDeskOptions = {}
): Promise<BrowserDesk> {
  const firstName = DEFAULT_FIRST_NAME;
  const lastName = buildLetterToken();
  const receptionist = await createSignedInUser(admin.api, made, {
    role: AccountRole.Receptionist,
    status: AccountStatus.Active,
    firstName,
    lastName,
  });
  const bookable = await createBookableRoom(admin, made, {
    hotel: {
      timeZone: options.timeZone ?? BOOKING_TIME_ZONE,
      receptionistIds: [receptionist.user.id],
    },
  });
  return {
    token: receptionist.token,
    user: receptionist.user,
    session: readSession(receptionist.user),
    firstName,
    lastName,
    ...bookable,
  };
}

/** A customer with the names the test chooses (and a phone when it names one), signed in. */
export async function createNamedCustomer(
  api: APIRequestContext,
  made: Made,
  names: { lastName: string; firstName?: string; phone?: string }
): Promise<{ id: string; firstName: string; lastName: string; phone?: string }> {
  const firstName = names.firstName ?? DEFAULT_FIRST_NAME;
  const { user } = await createSignedInUser(api, made, {
    role: AccountRole.Customer,
    firstName,
    lastName: names.lastName,
    ...(names.phone === undefined ? {} : { phone: names.phone }),
  });
  return { id: user.id, firstName, lastName: names.lastName, phone: names.phone };
}

/** What a stored booking of the desk's hotel is: its state, when it starts (days from the hotel's today), its length, its room. */
export interface DeskStay {
  status: StoredStatus;
  fromToday: number;
  nights: number;
  roomId?: string;
  guests?: number;
  rejectionReason?: string;
}

/** Stores a booking of a customer in the desk's hotel through test support. */
export async function createCustomerStay(
  api: APIRequestContext,
  desk: FrontDesk,
  stay: DeskStay & { customerId: string }
): Promise<string> {
  const target = { stayRoom: desk, customerId: stay.customerId, roomId: stay.roomId };
  return (await createStoredStay(api, target, stay)).id;
}

/** Stores a booking of a visitor (no account) in the desk's hotel through test support. */
export async function createVisitorStay(
  api: APIRequestContext,
  desk: FrontDesk,
  stay: DeskStay
): Promise<{ id: string; firstName: string; lastName: string; phone: string }> {
  const dates = buildStay({
    timeZone: desk.hotel.timeZone,
    fromToday: stay.fromToday,
    nights: stay.nights,
  });
  const visitor = {
    firstName: DEFAULT_FIRST_NAME,
    lastName: buildLetterToken(),
    phone: buildPhone(),
  };
  const id = await createTestBooking(api, stay.roomId ?? desk.room.id, {
    ...dates,
    status: stay.status,
    guests: stay.guests ?? 1,
    visitor,
  });
  return { id, ...visitor };
}

/** The query string of GET /desk/bookings: each state is its own `status`. */
function buildDeskQuery(query: DeskQuery): string {
  const { status, ...rest } = query;
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(rest)) params.append(name, String(value));
  for (const state of status ?? []) params.append('status', state);
  return params.toString();
}

/** GET /desk/bookings, answered as it is; no token sends no session. */
export async function sendDeskList(
  api: APIRequestContext,
  token: string | undefined,
  query: DeskQuery = {}
): Promise<APIResponse> {
  return api.get(`desk/bookings?${buildDeskQuery(query)}`, {
    headers: token ? buildBearer(token) : {},
  });
}

/** GET /desk/bookings/{id}, answered as it is; no token sends no session. */
export async function sendDeskBooking(
  api: APIRequestContext,
  token: string | undefined,
  bookingId: string
): Promise<APIResponse> {
  return api.get(`desk/bookings/${bookingId}`, { headers: token ? buildBearer(token) : {} });
}

/** GET /desk/hotels, answered as it is; no token sends no session. */
export async function sendDeskHotels(
  api: APIRequestContext,
  token: string | undefined
): Promise<APIResponse> {
  return api.get('desk/hotels', { headers: token ? buildBearer(token) : {} });
}

/** The page the desk lists: asserts the answer is 200 (the body is shown when it is not). */
async function expectDeskList(
  api: APIRequestContext,
  token: string,
  query: DeskQuery = {}
): Promise<DeskBookingPage> {
  const response = await sendDeskList(api, token, query);
  expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
  return (await response.json()) as DeskBookingPage;
}

/** The ids of the bookings the desk lists, in the order it lists them (asserts 200). */
export async function expectDeskIds(
  api: APIRequestContext,
  token: string,
  query: DeskQuery = {}
): Promise<string[]> {
  return listIds((await expectDeskList(api, token, query)).items);
}

/** One booking as the desk reads it: asserts the answer is 200 (the body is shown when it is not). */
export async function expectDeskBooking(
  api: APIRequestContext,
  token: string,
  bookingId: string
): Promise<DeskBooking> {
  const response = await sendDeskBooking(api, token, bookingId);
  expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
  return (await response.json()) as DeskBooking;
}

const ONE_NIGHT_STAY = 1;

/** Stores a booking of the customer starting on each of the days (counted from the hotel's today); the ids come in the order of the days. */
export async function createStaysOnDays(
  api: APIRequestContext,
  desk: FrontDesk,
  stay: { customerId: string; days: number[] } & Partial<DeskStay>
): Promise<string[]> {
  const ids: string[] = [];
  for (const day of stay.days)
    ids.push(
      await createCustomerStay(api, desk, {
        status: StoredStatus.Confirmed,
        nights: ONE_NIGHT_STAY,
        ...stay,
        fromToday: day,
      })
    );
  return ids;
}

/** A period of the filter whose days are counted from today in the desk's hotel (its zone, BKG-INV-004). */
export function buildDeskPeriod(
  desk: FrontDesk,
  fromToday: number,
  toToday: number
): { from: string; to: string } {
  const today = readTodayIn(desk.hotel.timeZone);
  return { from: addDays(today, fromToday), to: addDays(today, toToday) };
}

export const DESK_REJECTION_REASON = 'No room is free that night';

/** A booking of each state the desk shows, and the stay it is stored with (days from the hotel's today); a stay not over yet is far from the change window. */
export const DESK_STATE_STAYS: (DeskStay & { state: string })[] = [
  { state: 'REQUESTED', status: StoredStatus.Requested, fromToday: 10, nights: 1 },
  { state: 'NEEDS_CALL', status: StoredStatus.NeedsCall, fromToday: 11, nights: 1 },
  { state: 'CONFIRMED', status: StoredStatus.Confirmed, fromToday: 12, nights: 1 },
  {
    state: 'REJECTED',
    status: StoredStatus.Rejected,
    fromToday: 13,
    nights: 1,
    rejectionReason: DESK_REJECTION_REASON,
  },
  { state: 'CANCELLED', status: StoredStatus.Cancelled, fromToday: 14, nights: 1 },
  { state: 'COMPLETED', status: StoredStatus.Confirmed, fromToday: -10, nights: 2 },
  { state: 'IN_PROGRESS', status: StoredStatus.Confirmed, fromToday: -1, nights: 3 },
];

/** Stores a booking of the customer in each of the desk's states; the ids by the state the desk shows. */
export async function createStatesOfDesk(
  api: APIRequestContext,
  desk: FrontDesk,
  customerId: string
): Promise<Map<string, string>> {
  const idOfState = new Map<string, string>();
  for (const stay of DESK_STATE_STAYS)
    idOfState.set(stay.state, await createCustomerStay(api, desk, { ...stay, customerId }));
  return idOfState;
}

const SECONDS_PER_HOUR = 3600;

/** The seconds of the change window (`domain.stay.changeWindowHours`) before the check-in time. */
export const CHANGE_WINDOW_SECONDS =
  PRODUCT_CONFIG.domain.stay.changeWindowHours * SECONDS_PER_HOUR;

/** The instant `secondsBefore` seconds before the check-in time on the check-in day of a stay in a hotel of the eastern zone (`EASTERN_ZONE`). */
export function buildInstantBeforeCheckIn(
  desk: FrontDesk,
  checkIn: string,
  secondsBefore: number
): string {
  const start = buildLocalInstant(checkIn, `${desk.hotel.checkInTime}:00`, EASTERN_ZONE_OFFSET);
  return buildInstantAfterSeconds(start, -secondsBefore);
}

/** Who sends a desk read and about which booking (only the read of one booking uses it). */
export interface DeskReadCall {
  api: APIRequestContext;
  token: string | undefined;
  bookingId: string;
}

/** The three reads of the desk (B-18), each as a caller sends it. */
export const DESK_READS = [
  { name: 'GET /desk/bookings', send: (call: DeskReadCall) => sendDeskList(call.api, call.token) },
  {
    name: 'GET /desk/bookings/{bookingId}',
    send: (call: DeskReadCall) => sendDeskBooking(call.api, call.token, call.bookingId),
  },
  { name: 'GET /desk/hotels', send: (call: DeskReadCall) => sendDeskHotels(call.api, call.token) },
];

/** What GET /desk/bookings answered: the response (its status is the test's to assert), the page it carries and the ids in its order. */
export interface FetchedDeskList {
  response: APIResponse;
  page: DeskBookingPage;
  ids: string[];
}

/** GET /desk/bookings: the response with its page; the page is empty when the answer was not 200. */
export async function fetchDeskList(
  api: APIRequestContext,
  token: string,
  query: DeskQuery = {}
): Promise<FetchedDeskList> {
  const response = await sendDeskList(api, token, query);
  const page: DeskBookingPage = response.ok()
    ? ((await response.json()) as DeskBookingPage)
    : { items: [], total: 0, page: 0, size: 0 };
  return { response, page, ids: listIds(page.items) };
}

/** What GET /desk/bookings/{id} answered: the response and the booking it carries (none unless 200). */
export interface FetchedDeskBooking {
  response: APIResponse;
  booking: DeskBooking | undefined;
}

/** GET /desk/bookings/{id}: the response with its booking, when there is one. */
export async function fetchDeskBooking(
  api: APIRequestContext,
  token: string,
  bookingId: string
): Promise<FetchedDeskBooking> {
  const response = await sendDeskBooking(api, token, bookingId);
  return {
    response,
    booking: response.ok() ? ((await response.json()) as DeskBooking) : undefined,
  };
}

/** A booking of a new customer (a unique last name, a phone when `phone` says) in the desk's hotel: the booking's id, the customer's first and last name and phone. */
export async function createStayOfNewCustomer(
  visit: { api: APIRequestContext; made: Made },
  desk: FrontDesk,
  stay: DeskStay & { phone?: string }
): Promise<{ id: string; firstName: string; lastName: string; phone?: string }> {
  const lastName = buildLetterToken();
  const customer = await createNamedCustomer(visit.api, visit.made, {
    lastName,
    phone: stay.phone,
  });
  const id = await createCustomerStay(visit.api, desk, { ...stay, customerId: customer.id });
  return { id, firstName: customer.firstName, lastName, phone: stay.phone };
}
