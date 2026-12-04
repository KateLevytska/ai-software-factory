import { expect, mergeTests } from '@playwright/test';
import { AccountRole, readSession } from '../support/accounts.ts';
import { OPEN_STAY_FROM_TODAY } from '../support/admin-journey.ts';
import { createBrowserSession } from '../support/browser-session.ts';
import { createBookableRoom } from '../support/bookings.ts';
import { sendBookingCancel } from '../support/booking-change.ts';
import { test as browser } from '../support/fixtures/browser.ts';
import { test as rooms } from '../support/fixtures/rooms.ts';
import { HttpStatus } from '../support/http.ts';
import { readBaseOrigin } from '../support/network.ts';
import { buildCityName } from '../support/hotels-list.ts';
import { createSignedInUser } from '../support/profile.ts';
import { createReviewableBooking } from '../support/reviews.ts';
import { JOURNEY_TEXT } from '../support/customer-journey-texts.ts';
import { AdminHotelsPage } from './admin-hotels.page.ts';
import { HotelsPage } from './hotels.page.ts';
import { MyBookingsPage } from './my-bookings.page.ts';

const test = mergeTests(browser, rooms);

const HOTEL_NOT_FOUND = /не знайдено/i;

test('Q-04 AC-5: a hotel with an open booking is not deleted; once all are over it leaves the lists and the past booking keeps its name @BKG-RES-003 @BKG-AUTH-001', async ({
  page,
  api,
  made,
  admin,
  browser: chromium,
}) => {
  test.setTimeout(120_000);
  const customer = await createSignedInUser(api, made, AccountRole.Customer);
  const city = buildCityName();
  const { hotel, room } = await createBookableRoom(admin, made, { hotel: { city } });
  await createReviewableBooking(api, { hotel, room }, { customerId: customer.user.id });
  const openId = await createReviewableBooking(
    api,
    { hotel, room },
    { customerId: customer.user.id, fromToday: OPEN_STAY_FROM_TODAY }
  );

  const hotels = new AdminHotelsPage(page);
  await hotels.openAsAdminShowing({ api, made }, hotel.name);
  await expect(hotels.locateRow(hotel.name)).toBeVisible();
  // the witness of the public list: while the hotel exists a visitor's list of its city shows it,
  // so the empty list after the deletion is the deletion and not a city that lists nothing
  const visitor = await chromium.newContext({ baseURL: readBaseOrigin() });
  const list = new HotelsPage(await visitor.newPage());
  await list.openCity(city, 1);
  await expect(list.locateCard(hotel.name)).toBeVisible();

  await hotels.askToRemove(hotel.name);
  await hotels.confirmDeletion.click();
  await expect(hotels.refusedToast).toBeVisible();
  await expect(hotels.locateRow(hotel.name)).toBeVisible();

  const cancelled = await sendBookingCancel({ api, token: customer.token }, openId);
  expect(cancelled.status(), await cancelled.text()).toBe(HttpStatus.Ok);

  await hotels.askToRemove(hotel.name);
  await hotels.confirmDeletion.click();
  await expect(hotels.deletedToast).toBeVisible();
  await expect(hotels.locateRow(hotel.name)).toHaveCount(0);
  await page.reload();
  await expect(hotels.heading).toBeVisible();
  await expect(hotels.locateRow(hotel.name)).toHaveCount(0);
  await list.openCity(city, 0);
  await expect(list.empty).toBeVisible();
  await visitor.close();
  await page.goto(`/hotels/${hotel.id}`);
  await expect(page.getByText(HOTEL_NOT_FOUND).first()).toBeVisible();

  const owner = await chromium.newContext({ baseURL: readBaseOrigin() });
  const ownerPage = await owner.newPage();
  await createBrowserSession(ownerPage, readSession(customer.user));
  const bookings = new MyBookingsPage(ownerPage);
  await bookings.open();
  await bookings.openTab(JOURNEY_TEXT.pastTab);
  await expect(bookings.locateCard(hotel.name)).toBeVisible();
  await owner.close();
});
