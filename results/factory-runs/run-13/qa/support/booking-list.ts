import type { APIRequestContext, APIResponse } from '@playwright/test';
import { addDays, readTodayIn } from './dates.ts';
import type { Made } from './accounts.ts';
import {
  createBookableRoom,
  createStoredBooking,
  type BookableRoom,
  type BookingView,
} from './bookings.ts';
import { StoredStatus } from './free-rooms.ts';
import { buildOptionalBearer, hasStatus, HttpStatus } from './http.ts';
import type { Caller, ListPage } from './hotels.ts';

/** The tabs of the customer's list of bookings (contract `BookingTab`). */
export enum BookingTab {
  Upcoming = 'upcoming',
  Past = 'past',
  Cancelled = 'cancelled',
}

export type BookingListPage = ListPage<BookingView>;

/** The query of the list: the tab and the page, each of which a test may send wrong. */
export type BookingListQuery = Record<string, string | number>;

/** GET /bookings with a query, answered as it is; no token sends no session. */
export async function sendBookingList(
  api: APIRequestContext,
  token: string | undefined,
  query: BookingListQuery
): Promise<APIResponse> {
  return api.get('bookings', { headers: buildOptionalBearer(token), params: query });
}

/** A page of the customer's bookings of a tab, checked 200 (the setup and the witness of a test about something else). */
async function expectBookingList(
  api: APIRequestContext,
  token: string,
  query: BookingListQuery
): Promise<BookingListPage> {
  const response = await sendBookingList(api, token, query);
  if (!hasStatus(response, HttpStatus.Ok))
    throw new Error(`GET /bookings answered ${response.status()}: ${await response.text()}`);
  return (await response.json()) as BookingListPage;
}

/** The bookings of the customer in a tab, in the order the list gives them. */
export async function expectBookingsOfTab(
  api: APIRequestContext,
  token: string,
  tab: BookingTab
): Promise<BookingView[]> {
  return (await expectBookingList(api, token, { tab })).items;
}

/** What a test stores for a customer: the state, the first night counted from the hotel's today and the nights. */
export interface StoredStayOptions {
  status: StoredStatus;
  fromToday: number;
  nights: number;
  rejectionReason?: string;
}

/** Stores a booking of the room for a customer through test support, its stay counted from the hotel's today. */
export async function createStoredStay(
  api: APIRequestContext,
  target: { stayRoom: BookableRoom; customerId: string; roomId?: string },
  options: StoredStayOptions
): Promise<{ id: string; status: string }> {
  const checkIn = addDays(readTodayIn(target.stayRoom.hotel.timeZone), options.fromToday);
  return createStoredBooking(api, {
    roomId: target.roomId ?? target.stayRoom.room.id,
    customerId: target.customerId,
    guests: 1,
    status: options.status,
    checkIn,
    checkOut: addDays(checkIn, options.nights),
    ...(options.rejectionReason === undefined ? {} : { rejectionReason: options.rejectionReason }),
  });
}

/** A booking stored in a hotel of another zone: the booking and the hotel's own days and check-in time. */
export interface ZonedStay {
  id: string;
  checkIn: string;
  checkOut: string;
  checkInTime: string;
  home: BookableRoom;
}

/** What `createZonedStay` stores: whose booking, in a hotel of which zone, in which state, for how long. */
export interface ZonedStayTarget {
  customerId: string;
  timeZone: string;
  status: StoredStatus;
  fromToday: number;
  nights: number;
}

/** A hotel in the zone with a room, and a booking of it for the customer, stored with the real clock. */
export async function createZonedStay(
  admin: Caller,
  made: Made,
  target: ZonedStayTarget
): Promise<ZonedStay> {
  const stayRoom = await createBookableRoom(admin, made, {
    hotel: { timeZone: target.timeZone },
  });
  const stored = await createStoredStay(
    admin.api,
    { stayRoom, customerId: target.customerId },
    target
  );
  const checkIn = addDays(readTodayIn(target.timeZone), target.fromToday);
  return {
    id: stored.id,
    checkIn,
    checkOut: addDays(checkIn, target.nights),
    checkInTime: stayRoom.hotel.checkInTime,
    home: stayRoom,
  };
}

/** The ids of the customer's bookings in each tab: what a booking in one tab must leave empty in the others. */
export async function expectIdsByTab(
  api: APIRequestContext,
  token: string
): Promise<Record<BookingTab, string[]>> {
  return {
    [BookingTab.Upcoming]: (await expectBookingsOfTab(api, token, BookingTab.Upcoming)).map(
      item => item.id
    ),
    [BookingTab.Past]: (await expectBookingsOfTab(api, token, BookingTab.Past)).map(
      item => item.id
    ),
    [BookingTab.Cancelled]: (await expectBookingsOfTab(api, token, BookingTab.Cancelled)).map(
      item => item.id
    ),
  };
}

/** Every tab empty, and only `tab` holding the ids: the whole list of a customer whose bookings are all in one tab. */
export function buildIdsByTab(tab: BookingTab, ids: string[]): Record<BookingTab, string[]> {
  return {
    [BookingTab.Upcoming]: [],
    [BookingTab.Past]: [],
    [BookingTab.Cancelled]: [],
    [tab]: ids,
  };
}

/** The page a list answered with (its status is asserted by the test that asked). */
export async function readBookingListBody(response: APIResponse): Promise<BookingListPage> {
  return (await response.json()) as BookingListPage;
}

const STORED_BATCH_SIZE = 10;

/** `count` upcoming CONFIRMED one-night bookings of the room for the customer, each on its own day, stored `STORED_BATCH_SIZE` at a time. */
export async function createStoredStays(
  api: APIRequestContext,
  target: { stayRoom: BookableRoom; customerId: string },
  count: number
): Promise<void> {
  for (let first = 1; first <= count; first += STORED_BATCH_SIZE) {
    const days = Array.from(
      { length: Math.min(STORED_BATCH_SIZE, count - first + 1) },
      (_, index) => first + index
    );
    await Promise.all(
      days.map(fromToday =>
        createStoredStay(api, target, { status: StoredStatus.Confirmed, fromToday, nights: 1 })
      )
    );
  }
}
