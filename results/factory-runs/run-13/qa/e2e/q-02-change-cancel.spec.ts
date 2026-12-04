import { expect } from '@playwright/test';
import { BookingChangePage } from './booking-change.page.ts';
import { CardsPage } from './cards.page.ts';
import { HotelPage } from './hotel-page.page.ts';
import { MyBookingsPage } from './my-bookings.page.ts';
import { buildSpacedPattern } from '../support/card-texts.ts';
import { JOURNEY_TEXT } from '../support/customer-journey-texts.ts';
import {
  createCustomerBooking,
  JOURNEY_NIGHTS,
  JOURNEY_OTHER_PRICE,
} from '../support/customer-journey.ts';
import { test } from '../support/fixtures/customer-journey.ts';

test('Q-02 AC-3: the customer changes the booking to another hotel and sees the new values @BKG-LC-002 @BKG-LC-001', async ({
  page,
  api,
  customer,
  journey,
}) => {
  const { hotel, other, stay } = journey;
  await createCustomerBooking(api, customer, { room: hotel, stay });
  const bookings = new MyBookingsPage(page);
  await bookings.open();
  await bookings.locateChangeLink(hotel.hotel.name).click();
  await new BookingChangePage(page).moveToRoom({
    hotelName: other.hotel.name,
    roomName: other.room.name,
  });

  await expect(bookings.locateToast(JOURNEY_TEXT.changedToast)).toBeVisible();
  await expect(bookings.locateCard(hotel.hotel.name)).toHaveCount(0);
  const card = bookings.locateCard(other.hotel.name);
  await expect(card).toBeVisible();
  await expect(card.getByText(JOURNEY_TEXT.waitingState)).toBeVisible();
  const total = await new CardsPage(page).readPrice(JOURNEY_OTHER_PRICE * JOURNEY_NIGHTS);
  await expect(card.getByText(buildSpacedPattern(total))).toBeVisible();
});

test('Q-02 AC-3: the former stay is offered again after the change @BKG-INV-001 @BKG-LC-002', async ({
  page,
  api,
  customer,
  journey,
}) => {
  const { hotel, other, stay } = journey;
  await createCustomerBooking(api, customer, { room: hotel, stay });
  const hotelPage = new HotelPage(page);
  await hotelPage.expectNothingOffered(hotel.hotel.id, stay, hotel.room.name);

  const bookings = new MyBookingsPage(page);
  await bookings.open();
  await bookings.locateChangeLink(hotel.hotel.name).click();
  await new BookingChangePage(page).moveToRoom({
    hotelName: other.hotel.name,
    roomName: other.room.name,
  });
  await expect(bookings.locateCard(other.hotel.name)).toBeVisible();

  await hotelPage.expectOffered(hotel.hotel.id, stay, hotel.room.name);
});

test('Q-02 AC-3: the cancelled booking is in the cancelled tab and the room is offered again @BKG-LC-001 @BKG-INV-001', async ({
  page,
  api,
  customer,
  journey,
}) => {
  const { hotel, stay } = journey;
  await createCustomerBooking(api, customer, { room: hotel, stay });
  const hotelPage = new HotelPage(page);
  await hotelPage.expectNothingOffered(hotel.hotel.id, stay, hotel.room.name);

  const bookings = new MyBookingsPage(page);
  await bookings.open();
  await bookings.cancel(hotel.hotel.name);
  await expect(bookings.locateToast(JOURNEY_TEXT.cancelledToast)).toBeVisible();
  await bookings.openTab(JOURNEY_TEXT.upcomingTab);
  await expect(bookings.locateCard(hotel.hotel.name)).toHaveCount(0);
  await bookings.openTab(JOURNEY_TEXT.cancelledTab);
  await expect(
    bookings.locateCard(hotel.hotel.name).getByText(JOURNEY_TEXT.cancelledState)
  ).toBeVisible();

  await hotelPage.expectOffered(hotel.hotel.id, stay, hotel.room.name);
});
