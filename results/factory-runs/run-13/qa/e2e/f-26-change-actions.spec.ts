import { expect } from '@playwright/test';
import { readSession } from '../support/accounts.ts';
import { BookingChangePage } from './booking-change.page.ts';
import { MyBookingsPage } from './my-bookings.page.ts';
import { createStoredStay } from '../support/booking-list.ts';
import { buildChangeRoute, CHANGE_TEXT } from '../support/booking-change-ui.ts';
import {
  buildBookingBody,
  createBookableRoom,
  createBooking,
  readBooking,
} from '../support/bookings.ts';
import { createCustomerWithPhone } from '../support/bookings.ts';
import { JOURNEY_TEXT } from '../support/customer-journey-texts.ts';
import { JOURNEY_GUESTS } from '../support/customer-journey.ts';
import { test } from '../support/fixtures/booking-change-ui.ts';
import { StoredStatus } from '../support/free-rooms.ts';

/** Stored states the API lets neither change nor cancel; the tab each is listed in. */
const REFUSED_STORED_STATES = [
  { status: StoredStatus.Rejected, tab: JOURNEY_TEXT.cancelledTab },
  { status: StoredStatus.Cancelled, tab: JOURNEY_TEXT.cancelledTab },
];

const MIDNIGHT_CHECK_IN = '00:00';

test('F-26 AC-1: a booking the API lets change and cancel shows both actions @BKG-LC-002', async ({
  page,
  api,
  customer,
  journey,
  bookingId,
}) => {
  const booking = await readBooking(api, readSession(customer).accessToken, bookingId);
  expect([booking.canChange, booking.canCancel]).toEqual([true, true]);

  const bookings = new MyBookingsPage(page);
  await bookings.open();
  const name = journey.hotel.hotel.name;
  await expect(bookings.locateChangeLink(name)).toHaveAttribute(
    'href',
    buildChangeRoute(bookingId)
  );
  await expect(bookings.locateAction(name, JOURNEY_TEXT.cancel)).toBeVisible();
});

for (const row of REFUSED_STORED_STATES) {
  test(`F-26 AC-1: a ${row.status} booking shows no change and no cancel action @BKG-LC-001`, async ({
    page,
    api,
    customer,
    journey,
  }) => {
    const stored = await createStoredStay(
      api,
      { stayRoom: journey.hotel, customerId: customer.id },
      { status: row.status, fromToday: 30, nights: 2, rejectionReason: 'QA reason' }
    );
    const booking = await readBooking(api, readSession(customer).accessToken, stored.id);
    expect([booking.canChange, booking.canCancel]).toEqual([false, false]);

    const bookings = new MyBookingsPage(page);
    await bookings.open();
    await bookings.openTab(row.tab);
    const name = journey.hotel.hotel.name;
    await expect(bookings.locateCard(name)).toBeVisible();
    await expect(bookings.locateChangeLink(name)).toHaveCount(0);
    await expect(bookings.locateAction(name, JOURNEY_TEXT.cancel)).toHaveCount(0);
  });
}

test('F-26 AC-1: a booking inside the change window shows no change and no cancel action @BKG-LC-002', async ({
  page,
  api,
  admin,
  made,
  customer,
}) => {
  const home = await createBookableRoom(admin, made, { hotel: { checkInTime: MIDNIGHT_CHECK_IN } });
  const stored = await createStoredStay(
    api,
    { stayRoom: home, customerId: customer.id },
    { status: StoredStatus.Confirmed, fromToday: 0, nights: 1 }
  );
  const booking = await readBooking(api, readSession(customer).accessToken, stored.id);
  expect([booking.canChange, booking.canCancel]).toEqual([false, false]);

  const bookings = new MyBookingsPage(page);
  await bookings.open();
  const name = home.hotel.name;
  await expect(bookings.locateCard(name)).toBeVisible();
  await expect(bookings.locateChangeLink(name)).toHaveCount(0);
  await expect(bookings.locateAction(name, JOURNEY_TEXT.cancel)).toHaveCount(0);
});

test('F-26 AC-1: the form of a booking that cannot be changed says so and leads back @BKG-LC-002', async ({
  page,
  api,
  customer,
  journey,
}) => {
  const stored = await createStoredStay(
    api,
    { stayRoom: journey.hotel, customerId: customer.id },
    { status: StoredStatus.Rejected, fromToday: 30, nights: 2, rejectionReason: 'QA reason' }
  );
  await page.goto(buildChangeRoute(stored.id));

  const form = new BookingChangePage(page);
  await expect(form.unavailable).toBeVisible();
  await expect(form.heading).toBeVisible();
  await expect(page.getByRole('heading', { level: 3, name: CHANGE_TEXT.cityField })).toHaveCount(0);
  await expect(form.save).toHaveCount(0);
  await expect(
    page.getByRole('alert').getByRole('link', { name: CHANGE_TEXT.back })
  ).toHaveAttribute('href', '/profile');
});

test("F-26 AC-1: another customer's booking has no change form for me @BKG-AUTH-001", async ({
  page,
  api,
  made,
  customer,
  journey,
}) => {
  const owner = await createCustomerWithPhone(api, made);
  const foreign = await createBooking(
    api,
    owner.accessToken,
    buildBookingBody(journey.hotel.room.id, journey.stay, { guests: JOURNEY_GUESTS })
  );
  expect(customer.id).not.toBe(owner.user.id);
  await page.goto(buildChangeRoute(foreign.id));

  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('alert').getByRole('link', { name: CHANGE_TEXT.back })).toBeVisible();
  await expect(page.getByText(journey.hotel.hotel.name)).toHaveCount(0);
  await expect(new BookingChangePage(page).save).toHaveCount(0);
});
