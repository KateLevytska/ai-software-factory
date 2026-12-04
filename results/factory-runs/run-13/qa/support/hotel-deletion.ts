import { expect, type APIRequestContext, type APIResponse } from '@playwright/test';
import { BookingTab, readBookingListBody, sendBookingList } from './booking-list.ts';
import {
  buildHotelStay,
  readBookingBody,
  type BookableRoom,
  type BookingView,
} from './bookings.ts';
import { sendDeskHotels, type DeskHotelList, type FrontDesk } from './desk.ts';
import {
  buildOfferStay,
  createTestBooking,
  fetchFreeRooms,
  listOfferIds,
  StoredStatus,
} from './free-rooms.ts';
import {
  expectRoomList,
  readListPage,
  sendHotelList,
  sendHotelRead,
  sendRoomRead,
  type AdminHotelRow,
  type Caller,
} from './hotels.ts';
import { buildOptionalBearer, hasStatus, HttpStatus, readProblem } from './http.ts';
import { fetchPopularList } from './popular.ts';
import { createReviewableBooking } from './reviews.ts';
import { RuleId } from './rule-id.ts';

/** What a deletion removes: a hotel (with its rooms) or one room. */
export enum DeletionTarget {
  Hotel = 'hotel',
  Room = 'room',
}

/** The hotel and the room a deletion is about. */
export interface DeletionIds {
  hotelId: string;
  roomId: string;
}

/** What the admin's two reads answer now: the hotel's and the room's. */
export interface Existence {
  hotel: HttpStatus;
  room: HttpStatus;
}

/** Both records are there. */
export const ALL_EXIST: Existence = { hotel: HttpStatus.Ok, room: HttpStatus.Ok };

/** One way to delete, with what the admin's reads show once it succeeded. */
export interface DeletionRow {
  target: DeletionTarget;
  send: (caller: Caller, ids: DeletionIds) => Promise<APIResponse>;
  afterDeletion: Existence;
}

/** DELETE /admin/hotels/{hotelId}, answered as it is. */
function sendHotelDelete(caller: Caller, ids: DeletionIds): Promise<APIResponse> {
  return caller.api.delete(`admin/hotels/${ids.hotelId}`, {
    headers: buildOptionalBearer(caller.token),
  });
}

/** DELETE /admin/rooms/{roomId}, answered as it is. */
function sendRoomDelete(caller: Caller, ids: DeletionIds): Promise<APIResponse> {
  return caller.api.delete(`admin/rooms/${ids.roomId}`, {
    headers: buildOptionalBearer(caller.token),
  });
}

/** A hotel's deletion takes its rooms with it. */
export const HOTEL_DELETION: DeletionRow = {
  target: DeletionTarget.Hotel,
  send: sendHotelDelete,
  afterDeletion: { hotel: HttpStatus.NotFound, room: HttpStatus.NotFound },
};

/** A room's deletion leaves its hotel. */
export const ROOM_DELETION: DeletionRow = {
  target: DeletionTarget.Room,
  send: sendRoomDelete,
  afterDeletion: { hotel: HttpStatus.Ok, room: HttpStatus.NotFound },
};

/** The two deletions of the contract. */
export const DELETION_ROWS: DeletionRow[] = [HOTEL_DELETION, ROOM_DELETION];

/** What the admin's reads of the hotel and of the room answer now. */
export async function readExistence(admin: Caller, ids: DeletionIds): Promise<Existence> {
  const hotel = await sendHotelRead(admin.api, admin.token, ids.hotelId);
  const room = await sendRoomRead(admin, ids.roomId);
  return { hotel: hotel.status(), room: room.status() };
}

/** A booking state to store, and the stay it is stored with (days from the hotel's today). */
export interface StoredState {
  label: string;
  status: StoredStatus;
  fromToday: number;
  nights: number;
}

const FAR_AHEAD_DAYS = 20;
const LONG_AGO_DAYS = -10;
const STARTED_YESTERDAY_DAYS = -1;
const DELETION_STAY_NIGHTS = 2;
const IN_PROGRESS_NIGHTS = 3;
const DELETION_REJECTION_REASON = 'QA: the hotel was full';

/** A confirmed booking not yet started: it holds the stay. */
export const CONFIRMED_STATE: StoredState = {
  label: 'CONFIRMED',
  status: StoredStatus.Confirmed,
  fromToday: FAR_AHEAD_DAYS,
  nights: DELETION_STAY_NIGHTS,
};

/** A booking whose stay is over (a confirmed booking in the past reads COMPLETED). */
export const COMPLETED_STATE: StoredState = {
  label: 'COMPLETED',
  status: StoredStatus.Confirmed,
  fromToday: LONG_AGO_DAYS,
  nights: DELETION_STAY_NIGHTS,
};

/** The states that hold the stay, whose booking stops a deletion (BKG-LC-001, BKG-RES-003). */
export const HOLDING_STATES: StoredState[] = [
  {
    label: 'REQUESTED',
    status: StoredStatus.Requested,
    fromToday: FAR_AHEAD_DAYS,
    nights: DELETION_STAY_NIGHTS,
  },
  {
    label: 'NEEDS_CALL',
    status: StoredStatus.NeedsCall,
    fromToday: FAR_AHEAD_DAYS,
    nights: DELETION_STAY_NIGHTS,
  },
  CONFIRMED_STATE,
  {
    label: 'IN_PROGRESS',
    status: StoredStatus.Confirmed,
    fromToday: STARTED_YESTERDAY_DAYS,
    nights: IN_PROGRESS_NIGHTS,
  },
];

/** The states of a booking that is over or released: it does not stop a deletion. */
export const OVER_STATES: StoredState[] = [
  COMPLETED_STATE,
  {
    label: 'CANCELLED',
    status: StoredStatus.Cancelled,
    fromToday: FAR_AHEAD_DAYS,
    nights: DELETION_STAY_NIGHTS,
  },
  {
    label: 'REJECTED',
    status: StoredStatus.Rejected,
    fromToday: FAR_AHEAD_DAYS,
    nights: DELETION_STAY_NIGHTS,
  },
];

/** Stores a booking of the room (a visitor's) in the state, as test support does; returns its id. */
export async function createStateBooking(
  api: APIRequestContext,
  bookable: BookableRoom,
  state: StoredState
): Promise<string> {
  return createTestBooking(api, bookable.room.id, {
    ...buildHotelStay(bookable.hotel, state.fromToday, state.nights),
    status: state.status,
    ...(state.status === StoredStatus.Rejected
      ? { rejectionReason: DELETION_REJECTION_REASON }
      : {}),
  });
}

/**
 * A customer's completed stay in the desk's room, then the deletion of the hotel or the room
 * (checked 204): the state a test of the kept bookings starts from. Returns the booking's id.
 */
export async function deleteAfterCompletedStay(
  admin: Caller,
  row: DeletionRow,
  stay: { desk: FrontDesk; customerId: string }
): Promise<string> {
  const bookingId = await createReviewableBooking(admin.api, stay.desk, {
    customerId: stay.customerId,
  });
  const deletion = await row.send(admin, {
    hotelId: stay.desk.hotel.id,
    roomId: stay.desk.room.id,
  });
  expect(deletion.status(), await deletion.text()).toBe(HttpStatus.NoContent);
  return bookingId;
}

const POPULARITY_BOOKINGS = 8;
const POPULARITY_FIRST_DAYS = -40;
const POPULARITY_STEP_DAYS = 3;

/** Completed bookings of the hotel's room made now, so that the start page ranks the hotel high. */
export async function createPopularityBookings(
  api: APIRequestContext,
  bookable: BookableRoom
): Promise<void> {
  for (let index = 0; index < POPULARITY_BOOKINGS; index++) {
    const fromToday = POPULARITY_FIRST_DAYS - index * POPULARITY_STEP_DAYS;
    await createTestBooking(api, bookable.room.id, {
      ...buildHotelStay(bookable.hotel, fromToday, DELETION_STAY_NIGHTS),
      status: StoredStatus.Confirmed,
    });
  }
}

/** Where a test looks: the product, the admin, and the receptionist of the hotel. */
export interface ListingContext {
  api: APIRequestContext;
  admin: Caller;
  desk: FrontDesk;
}

/** A read that lists hotels or rooms, as the ids it lists. */
export interface ListingRow {
  label: string;
  readIds: (context: ListingContext) => Promise<string[]>;
}

/** The body of a response asserted 200 (the body is shown when it is not). */
async function readOk<Body>(response: APIResponse): Promise<Body> {
  expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
  return (await response.json()) as Body;
}

/** The ids of the hotels the receptionist's desk lists. */
async function readDeskHotels(context: ListingContext): Promise<DeskHotelList['items']> {
  const response = await sendDeskHotels(context.api, context.desk.token);
  return (await readOk<DeskHotelList>(response)).items;
}

/** The reads a deleted hotel must be absent from (the lists of the contract, not its own page). */
export const HOTEL_LISTINGS: ListingRow[] = [
  {
    label: 'GET /hotels',
    readIds: async ({ api, desk }) => {
      const response = await api.get('hotels', { params: { hotelId: desk.hotel.id } });
      return (await readOk<{ items: { id: string }[] }>(response)).items.map(item => item.id);
    },
  },
  {
    label: 'GET /destinations',
    readIds: async ({ api, desk }) => {
      const response = await api.get('destinations', { params: { query: desk.hotel.name } });
      const page = await readOk<{ items: { hotelId?: string }[] }>(response);
      return page.items.flatMap(item => (item.hotelId ? [item.hotelId] : []));
    },
  },
  {
    label: 'GET /hotels/popular',
    readIds: async ({ api }) => {
      const { response, list } = await fetchPopularList(api);
      expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
      return list.items.map(item => item.id);
    },
  },
  {
    label: 'GET /admin/hotels',
    readIds: async ({ api, admin, desk }) => {
      const response = await sendHotelList(api, admin.token, { query: desk.hotel.name });
      expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
      return (await readListPage<AdminHotelRow>(response)).items.map(item => item.id);
    },
  },
  {
    label: 'GET /desk/hotels',
    readIds: async context => (await readDeskHotels(context)).map(item => item.id),
  },
];

/** The reads a deleted room must be absent from (the hotel stays and answers). */
export const ROOM_LISTINGS: ListingRow[] = [
  {
    label: 'the free rooms of the hotel',
    readIds: async ({ api, desk }) => {
      const { response, offers } = await fetchFreeRooms(
        api,
        desk.hotel.id,
        buildOfferStay(desk.hotel.timeZone)
      );
      expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
      return listOfferIds(offers);
    },
  },
  {
    label: 'GET /admin/hotels/{hotelId}/rooms',
    readIds: async ({ admin, desk }) =>
      (await expectRoomList(admin, desk.hotel.id)).items.map(room => room.id),
  },
  {
    label: 'GET /desk/hotels',
    readIds: async context => {
      const hotels = await readDeskHotels(context);
      const hotel = hotels.find(item => item.id === context.desk.hotel.id);
      return (hotel?.rooms ?? []).map(room => room.id);
    },
  },
];

/** A deletion raced against a booking of the room: the two answers and what they were about. */
export interface RaceOutcome {
  ids: DeletionIds;
  deletion: APIResponse;
  booking: APIResponse;
}

/** The two answers of a race that one of them wins: deleted and booking refused (404), or deletion refused (409) and booked (201). */
export const RACE_WINNERS = [
  [HttpStatus.NoContent, HttpStatus.NotFound],
  [HttpStatus.Conflict, HttpStatus.Created],
];

/**
 * The records and bodies agree with the one of the deletion and the booking that won:
 * a deletion that won left the hotel or room gone, a booking that won kept them (BKG-RES-003).
 */
export async function expectOneAccepted(
  admin: Caller,
  row: DeletionRow,
  outcome: RaceOutcome
): Promise<void> {
  const { ids, deletion, booking } = outcome;
  if (hasStatus(deletion, HttpStatus.NoContent)) {
    expect((await readProblem(booking)).status).toBe(HttpStatus.NotFound);
    expect(await readExistence(admin, ids)).toEqual(row.afterDeletion);
    return;
  }
  expect((await readProblem(deletion)).rule).toBe(RuleId.BkgRes003);
  expect((await readBookingBody(booking)).room.id).toBe(ids.roomId);
  expect(await readExistence(admin, ids)).toEqual(ALL_EXIST);
}

/** GET /bookings of the Past tab: the response (its status is the test's to assert) and the booking in it, undefined when it is not listed. */
interface FetchedPastBooking {
  response: APIResponse;
  booking: BookingView | undefined;
}

/** The booking in the customer's Past tab as GET /bookings lists it. */
async function fetchPastBooking(
  api: APIRequestContext,
  token: string,
  bookingId: string
): Promise<FetchedPastBooking> {
  const response = await sendBookingList(api, token, { tab: BookingTab.Past });
  if (!hasStatus(response, HttpStatus.Ok)) return { response, booking: undefined };
  const page = await readBookingListBody(response);
  return { response, booking: page.items.find(item => item.id === bookingId) };
}

/** A customer who owns the completed stay, as the helpers below take it. */
export interface StayOwner {
  user: { id: string };
  accessToken: string;
}

/** The customer's completed stay, the deletion of its hotel or room, then GET /bookings of the Past tab. */
export async function fetchPastBookingAfterDeletion(
  admin: Caller,
  row: DeletionRow,
  stay: { desk: FrontDesk; owner: StayOwner }
): Promise<FetchedPastBooking> {
  const bookingId = await deleteAfterCompletedStay(admin, row, {
    desk: stay.desk,
    customerId: stay.owner.user.id,
  });
  return fetchPastBooking(admin.api, stay.owner.accessToken, bookingId);
}
