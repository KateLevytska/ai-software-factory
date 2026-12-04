import { expect, mergeTests } from '@playwright/test';
import { HotelsPage } from './hotels.page.ts';
import { MyBookingsPage } from './my-bookings.page.ts';
import { createBookableRoom } from '../support/bookings.ts';
import { JOURNEY_TEXT } from '../support/customer-journey-texts.ts';
import { formatScore, signInCustomer } from '../support/customer-journey.ts';
import { test as browser } from '../support/fixtures/browser.ts';
import { test as rooms } from '../support/fixtures/rooms.ts';
import { ListParam } from '../support/hotels-list-texts.ts';
import { createReviewableBooking } from '../support/reviews.ts';

const test = mergeTests(browser, rooms);
const REVIEW_STARS = 4;

test('Q-02 AC-5: stars alone are sent and the card says the review was left @BKG-REV-001', async ({
  page,
  api,
  made,
  admin,
}) => {
  const stayRoom = await createBookableRoom(admin, made);
  const customer = await signInCustomer(page, { api, made });
  await createReviewableBooking(api, stayRoom, { customerId: customer.id });
  const bookings = new MyBookingsPage(page);
  await bookings.open();
  await bookings.openTab(JOURNEY_TEXT.pastTab);
  await expect(bookings.locateReviewButton(stayRoom.hotel.name)).toBeVisible();
  await bookings.enterReview(stayRoom.hotel.name, REVIEW_STARS);

  await expect(bookings.locateToast(JOURNEY_TEXT.reviewToast)).toBeVisible();
  const card = bookings.locateCard(stayRoom.hotel.name);
  await expect(card.getByText(JOURNEY_TEXT.reviewLeft)).toBeVisible();
  await expect(bookings.locateReviewButton(stayRoom.hotel.name)).toHaveCount(0);
});

test('Q-02 AC-5: after the review the hotel page and its card show the score @BKG-REV-001', async ({
  page,
  api,
  made,
  admin,
}) => {
  const stayRoom = await createBookableRoom(admin, made);
  const customer = await signInCustomer(page, { api, made });
  await createReviewableBooking(api, stayRoom, { customerId: customer.id });
  const score = new RegExp(`${formatScore(REVIEW_STARS)}.*${JOURNEY_TEXT.reviewCountOne}`);
  await page.goto(`/hotels/${stayRoom.hotel.id}`);
  await expect(page.getByRole('heading', { level: 1, name: stayRoom.hotel.name })).toBeVisible();
  await expect(page.getByText(score)).toHaveCount(0);

  const bookings = new MyBookingsPage(page);
  await bookings.open();
  await bookings.openTab(JOURNEY_TEXT.pastTab);
  await bookings.enterReview(stayRoom.hotel.name, REVIEW_STARS);
  await expect(
    bookings.locateCard(stayRoom.hotel.name).getByText(JOURNEY_TEXT.reviewLeft)
  ).toBeVisible();

  await page.goto(`/hotels/${stayRoom.hotel.id}`);
  await expect(page.getByText(score)).toBeVisible();
  const list = new HotelsPage(page);
  await list.open({ [ListParam.HotelId]: stayRoom.hotel.id });
  await expect(list.locateCard(stayRoom.hotel.name).getByText(score)).toBeVisible();
});
