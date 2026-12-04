import { expect } from '@playwright/test';
import { BookingChangePage } from './booking-change.page.ts';
import { CardsPage } from './cards.page.ts';
import {
  CHANGE_TEXT,
  createOtherCity,
  createRivalBooking,
  formatStayRange,
  OTHER_CITY_PRICE,
} from '../support/booking-change-ui.ts';
import { JOURNEY_TEXT } from '../support/customer-journey-texts.ts';
import { JOURNEY_NIGHTS, JOURNEY_OTHER_PRICE } from '../support/customer-journey.ts';
import { test } from '../support/fixtures/booking-change-ui.ts';
import { buildSpacedPattern } from '../support/card-texts.ts';
import { STEPPER_PLURALS } from '../support/other-fields-texts.ts';

const GUESTS_ABOVE_EVERY_ROOM = 3;

test("F-26 AC-2: the form opens filled with the booking's city, guests and dates, hotel and room", async ({
  page,
  journey,
  bookingId,
}) => {
  const form = new BookingChangePage(page);
  await form.open(bookingId);

  await expect(form.locateLine(journey.city)).toBeVisible();
  await expect(
    form.locateLine(`${JOURNEY_TEXT.guestsTwo} · ${formatStayRange(journey.stay)}`)
  ).toBeVisible();
  await expect(form.locateLine(journey.hotel.hotel.name)).toHaveCount(1);
  await expect(form.locateLine(journey.hotel.room.name)).toBeVisible();
  await expect(form.save).toBeEnabled();
});

test('F-26 AC-2: the city step offers the cities the API answers', async ({
  page,
  admin,
  made,
  journey,
  bookingId,
}) => {
  const elsewhere = await createOtherCity(admin, made, OTHER_CITY_PRICE);
  const form = new BookingChangePage(page);
  await form.open(bookingId);
  const options = await form.openCities();

  await expect(options.filter({ hasText: elsewhere.hotel.city })).toHaveCount(1);
  await expect(options.filter({ hasText: journey.city })).toHaveCount(1);
});

test('F-26 AC-2: a changed city clears the guests and the dates', async ({
  page,
  admin,
  made,
  bookingId,
}) => {
  const elsewhere = await createOtherCity(admin, made, OTHER_CITY_PRICE);
  const form = new BookingChangePage(page);
  await form.open(bookingId);
  await form.chooseCity(elsewhere.hotel.city);

  await expect(form.dates).toHaveValue('');
  await expect(form.guests.getByRole('status')).toHaveText(STEPPER_PLURALS[0].text);
});

test('F-26 AC-2: a changed city closes the hotel and the room steps and disables the action', async ({
  page,
  admin,
  made,
  bookingId,
}) => {
  const elsewhere = await createOtherCity(admin, made, OTHER_CITY_PRICE);
  const form = new BookingChangePage(page);
  await form.open(bookingId);
  await form.chooseCity(elsewhere.hotel.city);

  await expect(form.locateLine(CHANGE_TEXT.hotelWaits)).toBeVisible();
  await expect(form.locateLine(CHANGE_TEXT.roomWaits)).toBeVisible();
  await expect(form.locateLine(CHANGE_TEXT.priceWaits)).toBeVisible();
  await expect(form.save).toBeDisabled();
});

test('F-26 AC-2: the hotel step opens when the guests and dates are chosen and offers the hotels of the city', async ({
  page,
  admin,
  made,
  bookingId,
}) => {
  const elsewhere = await createOtherCity(admin, made, OTHER_CITY_PRICE);
  const form = new BookingChangePage(page);
  await form.open(bookingId);
  await form.chooseCity(elsewhere.hotel.city);
  await form.pickStayNextMonth(JOURNEY_NIGHTS);

  await expect(form.locateLine(CHANGE_TEXT.hotelWaits)).toHaveCount(0);
  const options = await form.openHotels();
  await expect(options).toHaveText([elsewhere.hotel.name]);
  await expect(form.locateLine(CHANGE_TEXT.roomWaits)).toBeVisible();
});

test('F-26 AC-2: the room step opens when the hotel is chosen and offers its rooms with their prices', async ({
  page,
  admin,
  made,
  bookingId,
}) => {
  const elsewhere = await createOtherCity(admin, made, OTHER_CITY_PRICE);
  const form = new BookingChangePage(page);
  await form.open(bookingId);
  await form.chooseCity(elsewhere.hotel.city);
  await form.pickStayNextMonth(JOURNEY_NIGHTS);
  await form.pickHotel(elsewhere.hotel.name);

  const room = form.locateRoom(elsewhere.room.name);
  await expect(room).toBeVisible();
  const total = await new CardsPage(page).readPrice(OTHER_CITY_PRICE * JOURNEY_NIGHTS);
  await expect(room.getByText(buildSpacedPattern(total))).toBeVisible();
  await expect(form.locateLine(CHANGE_TEXT.roomWaits)).toHaveCount(0);
});

test("F-26 AC-2: the hotel step offers only the hotels with a free room for the dates, the booking's own stay counted as free @BKG-INV-001", async ({
  page,
  api,
  made,
  journey,
  bookingId,
}) => {
  await createRivalBooking(api, made, { room: journey.other.room, stay: journey.stay });
  const form = new BookingChangePage(page);
  await form.open(bookingId);
  await form.openStep(JOURNEY_TEXT.changeHotelButton);
  const options = await form.openHotels();

  await expect(options).toHaveText([journey.hotel.hotel.name]);
});

test('F-26 AC-2: a party above every room of the city says no hotel is free @BKG-INV-002', async ({
  page,
  journey,
  bookingId,
}) => {
  const form = new BookingChangePage(page);
  await form.open(bookingId);
  await form.openStep(CHANGE_TEXT.changeDates);
  await form.moreGuests.click();
  await expect(form.guests.getByRole('status')).toContainText(String(GUESTS_ABOVE_EVERY_ROOM));

  await expect(page.getByRole('heading', { level: 2, name: CHANGE_TEXT.noHotels })).toBeVisible();
  await expect(form.locateLine(new RegExp(`${CHANGE_TEXT.inCity} ${journey.city}`))).toBeVisible();
  await expect(page.getByRole('combobox', { name: JOURNEY_TEXT.hotelField })).toHaveCount(0);
  await expect(form.save).toBeDisabled();
});

test('F-26 AC-2: a changed guests count clears the hotel and the room', async ({
  page,
  journey,
  bookingId,
}) => {
  const form = new BookingChangePage(page);
  await form.open(bookingId);
  await expect(form.locateLine(journey.hotel.room.name)).toBeVisible();
  await form.openStep(CHANGE_TEXT.changeDates);
  await form.lessGuests.click();

  await expect(form.locateLine(journey.hotel.room.name)).toHaveCount(0);
  await expect(form.locateLine(CHANGE_TEXT.roomWaits)).toBeVisible();
  await expect(page.getByRole('combobox', { name: JOURNEY_TEXT.hotelField })).toBeVisible();
  await expect(form.save).toBeDisabled();
});

test('F-26 AC-2: a changed hotel clears the room', async ({ page, journey, bookingId }) => {
  const form = new BookingChangePage(page);
  await form.open(bookingId);
  await form.chooseHotel(journey.other.hotel.name);

  await expect(form.locateLine(journey.hotel.room.name)).toHaveCount(0);
  await expect(form.locateRoom(journey.other.room.name)).toBeVisible();
  await expect(form.save).toBeDisabled();
  const price = await new CardsPage(page).readPrice(JOURNEY_OTHER_PRICE);
  await expect(
    form.locateRoom(journey.other.room.name).getByText(buildSpacedPattern(price))
  ).toBeVisible();
});
