import {
  BookingTab,
  createStoredStay,
  readBookingListBody,
  sendBookingList,
  type StoredStayOptions,
} from '../support/booking-list.ts';
import { HttpStatus } from '../support/http.ts';
import { test } from '../support/fixtures/bookings.ts';
import { expect } from '../support/fixtures.ts';
import { StoredStatus } from '../support/free-rooms.ts';
import { createRoom, listIds } from '../support/hotels.ts';

const ONE_NIGHT = 1;
const LIST_PAGE_SIZE = 2;
const TIED_STAYS = 4;
const PAGED_DAYS = [10, 11, 12, 13, 14];

/** For each tab: the state its bookings are stored in, the days of three stays and the order the tab lists them in. */
const ORDER_ROWS = [
  {
    tab: BookingTab.Upcoming,
    stored: StoredStatus.Confirmed,
    days: [30, 10, 20],
    expectedDays: [10, 20, 30],
    direction: 'ascending',
    tiedDay: 15,
  },
  {
    tab: BookingTab.Past,
    stored: StoredStatus.Confirmed,
    days: [-30, -10, -20],
    expectedDays: [-10, -20, -30],
    direction: 'descending',
    tiedDay: -15,
  },
  {
    tab: BookingTab.Cancelled,
    stored: StoredStatus.Cancelled,
    days: [30, 10, 20],
    expectedDays: [30, 20, 10],
    direction: 'descending',
    tiedDay: 15,
  },
];

const PAGED_LIST_ROWS = [
  { page: 0, first: 0, count: LIST_PAGE_SIZE },
  { page: 1, first: LIST_PAGE_SIZE, count: LIST_PAGE_SIZE },
  { page: 2, first: LIST_PAGE_SIZE * 2, count: 1 },
  { page: 3, first: PAGED_DAYS.length, count: 0 },
];

function buildOptions(stored: StoredStatus, fromToday: number): StoredStayOptions {
  return { status: stored, fromToday, nights: ONE_NIGHT };
}

for (const row of ORDER_ROWS) {
  test(`B-15 AC-2: the ${row.tab} tab is ordered by check-in ${row.direction}`, async ({
    api,
    customer,
    stayRoom,
  }) => {
    const ids = new Map<number, string>();
    for (const day of row.days) {
      const stored = await createStoredStay(
        api,
        { stayRoom, customerId: customer.user.id },
        buildOptions(row.stored, day)
      );
      ids.set(day, stored.id);
    }

    const response = await sendBookingList(api, customer.accessToken, { tab: row.tab });

    expect(response.status()).toBe(HttpStatus.Ok);
    const items = (await readBookingListBody(response)).items;
    expect(listIds(items)).toEqual(row.expectedDays.map(day => ids.get(day)));
  });

  test(`B-15 AC-2: in the ${row.tab} tab bookings with one check-in follow by id`, async ({
    api,
    admin,
    customer,
    stayRoom,
  }) => {
    const roomIds = [stayRoom.room.id];
    while (roomIds.length < TIED_STAYS)
      roomIds.push((await createRoom(admin, stayRoom.hotel.id)).id);
    const ids: string[] = [];
    for (const roomId of roomIds) {
      const stored = await createStoredStay(
        api,
        { stayRoom, customerId: customer.user.id, roomId },
        buildOptions(row.stored, row.tiedDay)
      );
      ids.push(stored.id);
    }

    const response = await sendBookingList(api, customer.accessToken, { tab: row.tab });

    expect(response.status()).toBe(HttpStatus.Ok);
    const items = (await readBookingListBody(response)).items;
    expect(listIds(items)).toEqual([...ids].sort());
  });
}

for (const row of PAGED_LIST_ROWS) {
  test(`B-15 AC-2: page ${row.page} of size ${LIST_PAGE_SIZE} holds ${row.count} of ${PAGED_DAYS.length} bookings with the total`, async ({
    api,
    customer,
    stayRoom,
  }) => {
    const ids: string[] = [];
    for (const day of PAGED_DAYS) {
      const stored = await createStoredStay(
        api,
        { stayRoom, customerId: customer.user.id },
        buildOptions(StoredStatus.Confirmed, day)
      );
      ids.push(stored.id);
    }

    const response = await sendBookingList(api, customer.accessToken, {
      tab: BookingTab.Upcoming,
      page: row.page,
      size: LIST_PAGE_SIZE,
    });

    expect(response.status()).toBe(HttpStatus.Ok);
    const page = await readBookingListBody(response);

    expect(listIds(page.items)).toEqual(ids.slice(row.first, row.first + row.count));
    expect(page).toMatchObject({ total: PAGED_DAYS.length, page: row.page, size: LIST_PAGE_SIZE });
  });
}
