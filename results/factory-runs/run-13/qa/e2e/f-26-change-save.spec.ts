import { expect } from '@playwright/test';
import { readSession } from '../support/accounts.ts';
import { BookingChangePage } from './booking-change.page.ts';
import { CardsPage } from './cards.page.ts';
import { MyBookingsPage } from './my-bookings.page.ts';
import { createStoredStay } from '../support/booking-list.ts';
import {
  buildChangeRoute,
  CHANGE_TEXT,
  closeQuestion,
  formatStayRange,
  QUESTION_CLOSERS,
} from '../support/booking-change-ui.ts';
import { expectBookingUntouched } from '../support/booking-change.ts';
import { readBooking } from '../support/bookings.ts';
import { buildSpacedPattern } from '../support/card-texts.ts';
import { JOURNEY_TEXT } from '../support/customer-journey-texts.ts';
import { JOURNEY_NIGHTS, JOURNEY_OTHER_PRICE, JOURNEY_PRICE } from '../support/customer-journey.ts';
import { readFormattedStayFromNextMonth } from '../support/dates.ts';
import { test } from '../support/fixtures/booking-change-ui.ts';
import { StoredStatus } from '../support/free-rooms.ts';
import { recordApiRequests } from '../support/network.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { readStateWord } from '../support/reception-texts.ts';

const CONFIRMED_WORD = readStateWord('CONFIRMED');
const LONGER_NIGHTS = 3;
const LONGER_STAY_NIGHTS_WORD = `${LONGER_NIGHTS} ночі`;

test('F-26 AC-3: the action asks first and the question names the new price', async ({
  page,
  api,
  customer,
  journey,
  bookingId,
}) => {
  const before = await readBooking(api, readSession(customer).accessToken, bookingId);
  const form = new BookingChangePage(page);
  await form.open(bookingId);
  await form.chooseHotel(journey.other.hotel.name);
  await form.chooseRoom(journey.other.room.name);
  await form.save.click();

  await expect(form.question).toBeVisible();
  const price = await new CardsPage(page).readPrice(JOURNEY_OTHER_PRICE * JOURNEY_NIGHTS);
  await expect(form.question.getByText(buildSpacedPattern(price))).toBeVisible();
  await expectBookingUntouched(api, readSession(customer).accessToken, before);
});

test('F-26 AC-3: choosing a room shows the new price beside the form', async ({
  page,
  journey,
  bookingId,
}) => {
  const form = new BookingChangePage(page);
  await form.open(bookingId);
  await form.chooseHotel(journey.other.hotel.name);
  await expect(form.summary.getByText(CHANGE_TEXT.priceWaits)).toBeVisible();
  await form.chooseRoom(journey.other.room.name);

  const cards = new CardsPage(page);
  const night = await cards.readPrice(JOURNEY_OTHER_PRICE);
  const total = await cards.readPrice(JOURNEY_OTHER_PRICE * JOURNEY_NIGHTS);
  await expect(form.summary.getByText(buildSpacedPattern(night))).toBeVisible();
  await expect(form.summary.getByText(buildSpacedPattern(total))).toBeVisible();
  await expect(form.summary.getByText(CHANGE_TEXT.priceWaits)).toHaveCount(0);
});

for (const row of QUESTION_CLOSERS) {
  test(`F-26 AC-3: closing the question with ${row.name} sends nothing`, async ({
    page,
    api,
    customer,
    journey,
    bookingId,
  }) => {
    const before = await readBooking(api, readSession(customer).accessToken, bookingId);
    const requests = recordApiRequests(page);
    const form = new BookingChangePage(page);
    await form.open(bookingId);
    await form.chooseHotel(journey.other.hotel.name);
    await form.chooseRoom(journey.other.room.name);
    await form.save.click();
    await closeQuestion(form.question, row.how, JOURNEY_TEXT.cancel);

    await expect(form.question).toBeHidden();
    await expect(page).toHaveURL(new RegExp(`${buildChangeRoute(bookingId)}$`));
    await expect(form.save).toBeEnabled();
    expect(requests.filter(request => request.method === 'PUT')).toEqual([]);
    await expectBookingUntouched(api, readSession(customer).accessToken, before);
  });
}

test('F-26 AC-3: a confirmed change shows the new hotel, the new price and that the hotel answers again @BKG-LC-001', async ({
  page,
  api,
  customer,
  journey,
}) => {
  const stored = await createStoredStay(
    api,
    { stayRoom: journey.hotel, customerId: customer.id },
    { status: StoredStatus.Confirmed, fromToday: 30, nights: JOURNEY_NIGHTS }
  );
  const token = readSession(customer).accessToken;
  const stay = await readBooking(api, token, stored.id);
  const bookings = new MyBookingsPage(page);
  await bookings.open();
  await expect(
    bookings.locateCard(journey.hotel.hotel.name).getByText(CONFIRMED_WORD)
  ).toBeVisible();

  await bookings.locateChangeLink(journey.hotel.hotel.name).click();
  await new BookingChangePage(page).moveToRoom({
    hotelName: journey.other.hotel.name,
    roomName: journey.other.room.name,
  });

  await expect(bookings.locateToast(JOURNEY_TEXT.changedToast)).toBeVisible();
  const card = bookings.locateCard(journey.other.hotel.name);
  await expect(card).toBeVisible();
  await expect(card.getByText(JOURNEY_TEXT.waitingState)).toBeVisible();
  await expect(card.getByText(CONFIRMED_WORD)).toHaveCount(0);
  const price = await new CardsPage(page).readPrice(JOURNEY_OTHER_PRICE * JOURNEY_NIGHTS);
  await expect(card.getByText(buildSpacedPattern(price))).toBeVisible();
  await expect(card.getByText(formatStayRange(stay))).toBeVisible();
  const stored2 = await readBooking(api, token, stored.id);
  expect([stored2.status, stored2.room.id]).toEqual(['REQUESTED', journey.other.room.id]);
});

test('F-26 AC-3: a confirmed change of the dates shows the new dates, nights and price', async ({
  page,
  journey,
  bookingId,
}) => {
  const form = new BookingChangePage(page);
  await form.open(bookingId);
  await form.openStep(CHANGE_TEXT.changeDates);
  await form.pickStayInShownMonth(LONGER_NIGHTS);
  await form.pickHotel(journey.hotel.hotel.name);
  await form.chooseRoom(journey.hotel.room.name);
  await form.saveAndConfirm();

  const bookings = new MyBookingsPage(page);
  await expect(bookings.locateToast(JOURNEY_TEXT.changedToast)).toBeVisible();
  const card = bookings.locateCard(journey.hotel.hotel.name);
  const range = await readFormattedStayFromNextMonth(page, {
    locale: PRODUCT_CONFIG.identity.locale,
    nights: LONGER_NIGHTS,
  });
  await expect(card.getByText(`${range} · ${LONGER_STAY_NIGHTS_WORD}`)).toBeVisible();
  const price = await new CardsPage(page).readPrice(JOURNEY_PRICE * LONGER_NIGHTS);
  await expect(card.getByText(buildSpacedPattern(price))).toBeVisible();
  await expect(card.getByText(JOURNEY_TEXT.waitingState)).toBeVisible();
});
