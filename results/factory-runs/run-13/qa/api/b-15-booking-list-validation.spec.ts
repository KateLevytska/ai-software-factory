import {
  BookingTab,
  readBookingListBody,
  sendBookingList,
  type BookingListQuery,
} from '../support/booking-list.ts';
import { test } from '../support/fixtures/bookings.ts';
import { expect } from '../support/fixtures.ts';
import { HttpStatus, listProblemFields, readProblem } from '../support/http.ts';

const MAX_LIST_SIZE = 100;

/** Queries the list refuses with 422, each naming the field that is wrong. */
const INVALID_ROWS: { name: string; query: BookingListQuery; field: string }[] = [
  { name: 'an unknown tab', query: { tab: 'archived' }, field: 'tab' },
  { name: 'a tab in capitals', query: { tab: 'UPCOMING' }, field: 'tab' },
  { name: 'no tab', query: {}, field: 'tab' },
  { name: 'an unknown parameter', query: { tab: BookingTab.Upcoming, sort: 'id' }, field: 'sort' },
  { name: 'size 0', query: { tab: BookingTab.Upcoming, size: 0 }, field: 'size' },
  {
    name: `a size of ${MAX_LIST_SIZE + 1}`,
    query: { tab: BookingTab.Upcoming, size: MAX_LIST_SIZE + 1 },
    field: 'size',
  },
  { name: 'a negative page', query: { tab: BookingTab.Upcoming, page: -1 }, field: 'page' },
  {
    name: 'a page that is not a number',
    query: { tab: BookingTab.Upcoming, page: 'x' },
    field: 'page',
  },
];

for (const row of INVALID_ROWS) {
  test(`B-15 AC-2: ${row.name} is 422 naming ${row.field}`, async ({ api, customer }) => {
    const response = await sendBookingList(api, customer.accessToken, row.query);

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(response))).toContain(row.field);
  });
}

test(`B-15 AC-2: a size of ${MAX_LIST_SIZE} is accepted and echoed`, async ({ api, customer }) => {
  const response = await sendBookingList(api, customer.accessToken, {
    tab: BookingTab.Upcoming,
    size: MAX_LIST_SIZE,
  });

  expect(response.status()).toBe(HttpStatus.Ok);
  const page = await readBookingListBody(response);

  expect(page).toMatchObject({ items: [], total: 0, page: 0, size: MAX_LIST_SIZE });
});

test('B-15 AC-2: without a page or a size the first page of the default size is answered', async ({
  api,
  customer,
}) => {
  const response = await sendBookingList(api, customer.accessToken, { tab: BookingTab.Past });

  expect(response.status()).toBe(HttpStatus.Ok);
  const page = await readBookingListBody(response);

  expect(page).toMatchObject({ page: 0, size: MAX_LIST_SIZE });
});
