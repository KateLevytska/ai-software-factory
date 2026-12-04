import {
  createCustomerStay,
  createStaysOnDays,
  createVisitorStay,
  expectDeskIds,
  fetchDeskList,
  sendDeskList,
} from '../support/desk.ts';
import { StoredStatus } from '../support/free-rooms.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/desk.ts';
import { createRoom } from '../support/hotels.ts';
import { HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';

const DESK_PAGE_SIZE = PRODUCT_CONFIG.domain.pages.desk;
const LARGEST_DESK_PAGE = 50;
const TIED_DESK_STAYS = 4;
const SMALL_PAGE_SIZE = 2;
const PAGED_DESK_DAYS = [10, 11, 12, 13, 14];

/** The days (from the hotel's today) of stays and the order the desk lists them in. */
const DESK_ORDER_ROWS = [
  {
    name: 'the stays not over yet, one of them under way, by check-in ascending',
    days: [30, 10, 20, -1],
    nights: 2,
    expectedDays: [-1, 10, 20, 30],
  },
  {
    name: 'the stays over by check-in descending',
    days: [-30, -10, -20],
    nights: 1,
    expectedDays: [-10, -20, -30],
  },
  {
    name: 'the stays not over yet before the stays over',
    days: [-10, 10],
    nights: 1,
    expectedDays: [10, -10],
  },
];

/** The two parts of the order: bookings with one check-in follow by id. */
const TIED_ROWS = [
  { name: 'not over yet', day: 15 },
  { name: 'over', day: -15 },
];

const PAGED_ROWS = [
  { page: 0, first: 0, count: SMALL_PAGE_SIZE },
  { page: 1, first: SMALL_PAGE_SIZE, count: SMALL_PAGE_SIZE },
  { page: 2, first: SMALL_PAGE_SIZE * 2, count: 1 },
  { page: 3, first: PAGED_DESK_DAYS.length, count: 0 },
];

test('B-18 AC-1: the desk lists the bookings of its own hotel and none of another hotel @BKG-AUTH-001 @BKG-DESK-001', async ({
  api,
  customer,
  frontDesk,
  otherDesk,
}) => {
  const [ownCustomerStay] = await createStaysOnDays(api, frontDesk, {
    customerId: customer.user.id,
    days: [10],
  });
  const ownVisitorStay = await createVisitorStay(api, frontDesk, {
    status: StoredStatus.Confirmed,
    fromToday: 20,
    nights: 1,
  });
  const [foreignStay] = await createStaysOnDays(api, otherDesk, {
    customerId: customer.user.id,
    days: [15],
  });

  const own = await fetchDeskList(api, frontDesk.token);

  expect(own.response.status()).toBe(HttpStatus.Ok);
  expect(own.ids).toEqual([ownCustomerStay, ownVisitorStay.id]);
  expect(own.page.total).toBe(2);
  expect(await expectDeskIds(api, otherDesk.token)).toEqual([foreignStay]);
});

for (const row of DESK_ORDER_ROWS)
  test(`B-18 AC-1: ${row.name}`, async ({ api, customer, frontDesk }) => {
    const ids = await createStaysOnDays(api, frontDesk, {
      customerId: customer.user.id,
      days: row.days,
      nights: row.nights,
    });
    const idOfDay = new Map(row.days.map((day, index) => [day, ids[index]]));

    const listed = await fetchDeskList(api, frontDesk.token);

    expect(listed.response.status()).toBe(HttpStatus.Ok);
    expect(listed.ids).toEqual(row.expectedDays.map(day => idOfDay.get(day)));
  });

for (const row of TIED_ROWS)
  test(`B-18 AC-1: bookings of one check-in ${row.name} follow by id`, async ({
    api,
    admin,
    customer,
    frontDesk,
  }) => {
    const roomIds = [frontDesk.room.id];
    while (roomIds.length < TIED_DESK_STAYS)
      roomIds.push((await createRoom(admin, frontDesk.hotel.id)).id);
    const ids: string[] = [];
    for (const roomId of roomIds)
      ids.push(
        await createCustomerStay(api, frontDesk, {
          customerId: customer.user.id,
          status: StoredStatus.Confirmed,
          fromToday: row.day,
          nights: 1,
          roomId,
        })
      );

    const listed = await fetchDeskList(api, frontDesk.token);

    expect(listed.response.status()).toBe(HttpStatus.Ok);
    expect(listed.ids).toEqual([...ids].sort());
  });

test('B-18 AC-1: a page holds domain.pages.desk bookings by default, with the total', async ({
  api,
  customer,
  frontDesk,
}) => {
  const days = Array.from({ length: DESK_PAGE_SIZE + 1 }, (_, index) => index + 5);
  const ids = await createStaysOnDays(api, frontDesk, { customerId: customer.user.id, days });

  const first = await fetchDeskList(api, frontDesk.token);
  const second = await fetchDeskList(api, frontDesk.token, { page: 1 });

  expect(first.response.status()).toBe(HttpStatus.Ok);
  expect(first.ids).toEqual(ids.slice(0, DESK_PAGE_SIZE));
  expect(first.page).toMatchObject({ total: ids.length, page: 0, size: DESK_PAGE_SIZE });
  expect(second.response.status()).toBe(HttpStatus.Ok);
  expect(second.ids).toEqual(ids.slice(DESK_PAGE_SIZE));
  expect(second.page).toMatchObject({ total: ids.length, page: 1, size: DESK_PAGE_SIZE });
});

for (const row of PAGED_ROWS)
  test(`B-18 AC-1: page ${row.page} of size ${SMALL_PAGE_SIZE} holds ${row.count} of ${PAGED_DESK_DAYS.length} bookings with the total`, async ({
    api,
    customer,
    frontDesk,
  }) => {
    const ids = await createStaysOnDays(api, frontDesk, {
      customerId: customer.user.id,
      days: PAGED_DESK_DAYS,
    });

    const listed = await fetchDeskList(api, frontDesk.token, {
      page: row.page,
      size: SMALL_PAGE_SIZE,
    });

    expect(listed.response.status()).toBe(HttpStatus.Ok);
    expect(listed.ids).toEqual(ids.slice(row.first, row.first + row.count));
    expect(listed.page).toMatchObject({
      total: PAGED_DESK_DAYS.length,
      page: row.page,
      size: SMALL_PAGE_SIZE,
    });
  });

test('B-18 AC-1: a page of the largest size is accepted and says its size', async ({
  api,
  frontDesk,
}) => {
  const response = await sendDeskList(api, frontDesk.token, { size: LARGEST_DESK_PAGE });

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(await response.json()).toMatchObject({ size: LARGEST_DESK_PAGE, total: 0, items: [] });
});

for (const size of [0, LARGEST_DESK_PAGE + 1])
  test(`B-18 AC-1: a page of size ${size} is answered 422 at size`, async ({ api, frontDesk }) => {
    const response = await sendDeskList(api, frontDesk.token, { size });

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(response))).toEqual(['size']);
  });
