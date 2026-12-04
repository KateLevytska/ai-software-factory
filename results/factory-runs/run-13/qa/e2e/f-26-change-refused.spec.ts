import { expect } from '@playwright/test';
import { readSession } from '../support/accounts.ts';
import { BookingChangePage } from './booking-change.page.ts';
import {
  createOtherCity,
  createRivalBooking,
  createSecondRoom,
  CHANGE_TEXT,
  OTHER_CITY_PRICE,
} from '../support/booking-change-ui.ts';
import { expectBookingUntouched, sendBookingCancel } from '../support/booking-change.ts';
import { readBooking } from '../support/bookings.ts';
import { readBrowserDayAfter } from '../support/dates.ts';
import { test } from '../support/fixtures/booking-change-ui.ts';
import { HttpStatus } from '../support/http.ts';
import { recordApiRequests } from '../support/network.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';

const SECOND_ROOM_PRICE = 2500;
const AVAILABLE_HOTELS_PATH = /\/available-hotels$/;

/**
 * The days the calendar of the form refuses (BKG-INV-003), counted from the browser's today. The
 * form counts today in the hotel's time zone (BKG-INV-004), which may be a day away from the
 * browser's, so each day lies two days beyond the edge: refused in every zone.
 */
const REFUSED_DAYS = [
  {
    name: 'a day past the booking window',
    ahead: PRODUCT_CONFIG.domain.stay.windowDays + 2,
  },
  { name: 'a day in the past', ahead: -2 },
];

for (const row of REFUSED_DAYS) {
  test(`F-26 AC-4: ${row.name} is struck through in the calendar and cannot be chosen @BKG-INV-003`, async ({
    page,
    admin,
    made,
    bookingId,
  }) => {
    const elsewhere = await createOtherCity(admin, made, OTHER_CITY_PRICE);
    const requests = recordApiRequests(page);
    const form = new BookingChangePage(page);
    await form.open(bookingId);
    await form.chooseCity(elsewhere.hotel.city);
    const refused = await readBrowserDayAfter(page, row.ahead);
    await form.openCalendarAt(refused.monthsAhead);
    await expect(form.locateDay(refused.day)).toHaveAttribute('aria-disabled', 'true');

    const sentBefore = requests.length;
    await form.chooseDay(refused.day);
    await expect(form.locateChosenDays()).toHaveCount(0);
    await expect(form.dates).toHaveValue('');
    expect(
      requests.slice(sentBefore).filter(sent => AVAILABLE_HOTELS_PATH.test(sent.path))
    ).toEqual([]);
  });
}

test('F-26 AC-4: a room taken meanwhile shows a message and the rooms to choose again @BKG-INV-001', async ({
  page,
  api,
  admin,
  made,
  customer,
  journey,
  bookingId,
}) => {
  const token = readSession(customer).accessToken;
  const before = await readBooking(api, token, bookingId);
  const second = await createSecondRoom(admin, journey.other.hotel.id, SECOND_ROOM_PRICE);
  const form = new BookingChangePage(page);
  await form.open(bookingId);
  await form.chooseHotel(journey.other.hotel.name);
  await form.chooseRoom(journey.other.room.name);
  await createRivalBooking(api, made, { room: journey.other.room, stay: journey.stay });
  await form.saveAndConfirm();

  await expect(form.locateAlert()).toContainText(journey.other.room.name);
  await expect(form.locateAlert()).toContainText(CHANGE_TEXT.taken);
  await expect(form.locateRoom(second.name)).toBeVisible();
  await expect(form.locateRoom(journey.other.room.name)).toHaveCount(0);
  await expect(form.save).toBeDisabled();
  await expect(page).toHaveURL(/\/change$/);
  await expectBookingUntouched(api, token, before);
});

test('F-26 AC-4: a 409 naming BKG-LC-002 says the booking can no longer be changed and reads it again @BKG-LC-002', async ({
  page,
  api,
  customer,
  journey,
  bookingId,
}) => {
  const token = readSession(customer).accessToken;
  const requests = recordApiRequests(page);
  const form = new BookingChangePage(page);
  await form.open(bookingId);
  await form.chooseHotel(journey.other.hotel.name);
  await form.chooseRoom(journey.other.room.name);
  const cancelled = await sendBookingCancel({ api, token }, bookingId);
  expect(cancelled.status()).toBe(HttpStatus.Ok);
  await form.saveAndConfirm();

  await expect(form.unavailable).toBeVisible();
  const path = `/bookings/${bookingId}`;
  const putAt = requests.findIndex(request => request.method === 'PUT' && request.path === path);
  expect(putAt).toBeGreaterThanOrEqual(0);
  const readsAfter = requests
    .slice(putAt + 1)
    .filter(request => request.method === 'GET' && request.path === path);
  expect(readsAfter.length).toBeGreaterThan(0);
  const stored = await readBooking(api, token, bookingId);
  expect([stored.status, stored.room.id]).toEqual(['CANCELLED', journey.hotel.room.id]);
});
