import {
  BookingTab,
  createStoredStay,
  expectBookingsOfTab,
  readBookingListBody,
  buildIdsByTab,
  expectIdsByTab,
  sendBookingList,
} from '../support/booking-list.ts';
import { HttpStatus } from '../support/http.ts';
import { createCustomerWithPhone } from '../support/bookings.ts';
import { test } from '../support/fixtures/bookings.ts';
import { expect } from '../support/fixtures.ts';
import { StoredStatus } from '../support/free-rooms.ts';
import { listIds } from '../support/hotels.ts';

const HOTEL_CLOSED_REASON = 'The hotel is closed for repairs';
const FUTURE_DAYS = 20;
const OVER_DAYS = -20;
const RUNNING_DAYS = -5;
const SHORT_NIGHTS = 2;
const RUNNING_NIGHTS = 12;

/** Where a booking stored in a state, far ahead / running / over, belongs and what the customer sees of it. */
const TAB_ROWS = [
  {
    name: 'a REQUESTED booking before check-in is upcoming',
    stored: StoredStatus.Requested,
    fromToday: FUTURE_DAYS,
    nights: SHORT_NIGHTS,
    tab: BookingTab.Upcoming,
    shown: 'REQUESTED',
  },
  {
    name: 'a NEEDS_CALL booking before check-in is upcoming',
    stored: StoredStatus.NeedsCall,
    fromToday: FUTURE_DAYS,
    nights: SHORT_NIGHTS,
    tab: BookingTab.Upcoming,
    shown: 'NEEDS_CALL',
  },
  {
    name: 'a NEEDS_CALL booking nobody answered after its check-in, before its check-out, is still upcoming',
    stored: StoredStatus.NeedsCall,
    fromToday: RUNNING_DAYS,
    nights: RUNNING_NIGHTS,
    tab: BookingTab.Upcoming,
    shown: 'NEEDS_CALL',
  },
  {
    name: 'a CONFIRMED booking before check-in is upcoming',
    stored: StoredStatus.Confirmed,
    fromToday: FUTURE_DAYS,
    nights: SHORT_NIGHTS,
    tab: BookingTab.Upcoming,
    shown: 'CONFIRMED',
  },
  {
    name: 'a CONFIRMED booking whose stay is running is upcoming and IN_PROGRESS',
    stored: StoredStatus.Confirmed,
    fromToday: RUNNING_DAYS,
    nights: RUNNING_NIGHTS,
    tab: BookingTab.Upcoming,
    shown: 'IN_PROGRESS',
  },
  {
    name: 'a CONFIRMED booking whose stay is over is past and COMPLETED',
    stored: StoredStatus.Confirmed,
    fromToday: OVER_DAYS,
    nights: SHORT_NIGHTS,
    tab: BookingTab.Past,
    shown: 'COMPLETED',
  },
  {
    name: 'a REQUESTED booking nobody answered before its check-out is past',
    stored: StoredStatus.Requested,
    fromToday: OVER_DAYS,
    nights: SHORT_NIGHTS,
    tab: BookingTab.Past,
    shown: 'REQUESTED',
  },
  {
    name: 'a NEEDS_CALL booking nobody answered before its check-out is past',
    stored: StoredStatus.NeedsCall,
    fromToday: OVER_DAYS,
    nights: SHORT_NIGHTS,
    tab: BookingTab.Past,
    shown: 'NEEDS_CALL',
  },
  {
    name: 'a CANCELLED booking before check-in is in the cancelled tab',
    stored: StoredStatus.Cancelled,
    fromToday: FUTURE_DAYS,
    nights: SHORT_NIGHTS,
    tab: BookingTab.Cancelled,
    shown: 'CANCELLED',
  },
  {
    name: 'a CANCELLED booking whose stay is over stays in the cancelled tab, not in past',
    stored: StoredStatus.Cancelled,
    fromToday: OVER_DAYS,
    nights: SHORT_NIGHTS,
    tab: BookingTab.Cancelled,
    shown: 'CANCELLED',
  },
  {
    name: 'a REJECTED booking before check-in is in the cancelled tab',
    stored: StoredStatus.Rejected,
    fromToday: FUTURE_DAYS,
    nights: SHORT_NIGHTS,
    tab: BookingTab.Cancelled,
    shown: 'REJECTED',
  },
];

for (const row of TAB_ROWS) {
  test(`B-15 AC-1: ${row.name} @BKG-LC-001`, async ({ api, customer, stayRoom }) => {
    const stored = await createStoredStay(
      api,
      { stayRoom, customerId: customer.user.id },
      {
        status: row.stored,
        fromToday: row.fromToday,
        nights: row.nights,
        ...(row.stored === StoredStatus.Rejected ? { rejectionReason: HOTEL_CLOSED_REASON } : {}),
      }
    );

    const response = await sendBookingList(api, customer.accessToken, { tab: row.tab });
    expect(response.status()).toBe(HttpStatus.Ok);
    const own = (await readBookingListBody(response)).items;

    expect(own.map(booking => ({ id: booking.id, status: booking.status }))).toEqual([
      { id: stored.id, status: row.shown },
    ]);
    expect(await expectIdsByTab(api, customer.accessToken)).toEqual(
      buildIdsByTab(row.tab, [stored.id])
    );
  });
}

test('B-15 AC-1: a customer lists only their own bookings @BKG-AUTH-001', async ({
  api,
  made,
  customer,
  stayRoom,
}) => {
  const stranger = await createCustomerWithPhone(api, made);
  const mine = await createStoredStay(
    api,
    { stayRoom, customerId: customer.user.id },
    { status: StoredStatus.Confirmed, fromToday: FUTURE_DAYS, nights: SHORT_NIGHTS }
  );
  const theirs = await createStoredStay(
    api,
    { stayRoom, customerId: stranger.user.id },
    { status: StoredStatus.Confirmed, fromToday: FUTURE_DAYS * 2, nights: SHORT_NIGHTS }
  );

  const response = await sendBookingList(api, customer.accessToken, { tab: BookingTab.Upcoming });
  expect(response.status()).toBe(HttpStatus.Ok);
  const myList = (await readBookingListBody(response)).items;
  const theirList = await expectBookingsOfTab(api, stranger.accessToken, BookingTab.Upcoming);

  expect(listIds(myList)).toEqual([mine.id]);
  expect(listIds(theirList)).toEqual([theirs.id]);
});

for (const tab of Object.values(BookingTab)) {
  test(`B-15 AC-1: a customer with no bookings gets an empty ${tab} tab`, async ({
    api,
    customer,
  }) => {
    const response = await sendBookingList(api, customer.accessToken, { tab });

    expect(response.status()).toBe(HttpStatus.Ok);
    expect(await response.json()).toMatchObject({ items: [], total: 0, page: 0 });
  });
}

test('B-15 AC-4: a REQUESTED booking keeps its state when its check-in has passed @BKG-LC-001', async ({
  api,
  customer,
  stayRoom,
}) => {
  const running = await createStoredStay(
    api,
    { stayRoom, customerId: customer.user.id },
    { status: StoredStatus.Requested, fromToday: RUNNING_DAYS, nights: RUNNING_NIGHTS }
  );

  const response = await sendBookingList(api, customer.accessToken, { tab: BookingTab.Upcoming });
  expect(response.status()).toBe(HttpStatus.Ok);
  const upcoming = (await readBookingListBody(response)).items;

  expect(upcoming.map(booking => ({ id: booking.id, status: booking.status }))).toEqual([
    { id: running.id, status: 'REQUESTED' },
  ]);
});

test('B-15 AC-5: a REJECTED booking shows its reason and a CANCELLED one shows none', async ({
  api,
  customer,
  stayRoom,
}) => {
  const rejected = await createStoredStay(
    api,
    { stayRoom, customerId: customer.user.id },
    {
      status: StoredStatus.Rejected,
      fromToday: FUTURE_DAYS,
      nights: SHORT_NIGHTS,
      rejectionReason: HOTEL_CLOSED_REASON,
    }
  );
  const cancelled = await createStoredStay(
    api,
    { stayRoom, customerId: customer.user.id },
    { status: StoredStatus.Cancelled, fromToday: FUTURE_DAYS, nights: SHORT_NIGHTS }
  );

  const response = await sendBookingList(api, customer.accessToken, { tab: BookingTab.Cancelled });
  expect(response.status()).toBe(HttpStatus.Ok);
  const items = (await readBookingListBody(response)).items;

  const reasons = Object.fromEntries(items.map(item => [item.id, item.rejectionReason]));
  expect(reasons).toEqual({ [rejected.id]: HOTEL_CLOSED_REASON, [cancelled.id]: null });
});

/** canReview is true for a COMPLETED booking without a review only (the booking with a review waits for B-17). */
const REVIEW_ROWS = [
  {
    name: 'a COMPLETED booking without a review can be reviewed',
    stored: StoredStatus.Confirmed,
    fromToday: OVER_DAYS,
    tab: BookingTab.Past,
    canReview: true,
  },
  {
    name: 'an upcoming CONFIRMED booking cannot be reviewed',
    stored: StoredStatus.Confirmed,
    fromToday: FUTURE_DAYS,
    tab: BookingTab.Upcoming,
    canReview: false,
  },
  {
    name: 'a past REQUESTED booking nobody answered cannot be reviewed',
    stored: StoredStatus.Requested,
    fromToday: OVER_DAYS,
    tab: BookingTab.Past,
    canReview: false,
  },
];

for (const row of REVIEW_ROWS) {
  test(`B-15 AC-1: in the list ${row.name} and shows no review yet @BKG-REV-001`, async ({
    api,
    customer,
    stayRoom,
  }) => {
    const stored = await createStoredStay(
      api,
      { stayRoom, customerId: customer.user.id },
      { status: row.stored, fromToday: row.fromToday, nights: SHORT_NIGHTS }
    );

    const response = await sendBookingList(api, customer.accessToken, { tab: row.tab });

    expect(response.status()).toBe(HttpStatus.Ok);
    const items = (await readBookingListBody(response)).items;
    expect(
      items.map(item => ({ id: item.id, hasReview: item.hasReview, canReview: item.canReview }))
    ).toEqual([{ id: stored.id, hasReview: false, canReview: row.canReview }]);
  });
}
