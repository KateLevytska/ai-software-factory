import { expect } from '@playwright/test';
import { CardsPage } from './cards.page.ts';
import { CodeStepPage } from './code-step.page.ts';
import { HotelPage } from './hotel-page.page.ts';
import { HotelsPage } from './hotels.page.ts';
import { MyBookingsPage } from './my-bookings.page.ts';
import { RegisterPage } from './register.page.ts';
import { keepSignedInUser } from '../support/browser-session.ts';
import { buildSpacedPattern } from '../support/card-texts.ts';
import { JOURNEY_TEXT } from '../support/customer-journey-texts.ts';
import { JOURNEY_GUESTS, JOURNEY_NIGHTS, JOURNEY_PRICE } from '../support/customer-journey.ts';
import { readFormattedStayFromNextMonth } from '../support/dates.ts';
import { test } from '../support/fixtures/customer-journey.ts';
import { buildPhone } from '../support/free-rooms.ts';
import { HOTELS_TEXT } from '../support/hotels-list-texts.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { buildRegistration, readRegistrationCode } from '../support/registration.ts';

test('Q-02 AC-1: a visitor finds a hotel, registers, books and has a booking waiting for the hotel @BKG-RES-002 @BKG-RES-001 @BKG-LC-001', async ({
  page,
  api,
  made,
  journey,
}) => {
  test.setTimeout(120_000);
  const { hotel, stay } = journey;
  const list = new HotelsPage(page);
  const hotelPage = new HotelPage(page);
  const cards = new CardsPage(page);
  const nightPrice = await cards.readPrice(JOURNEY_PRICE);
  const stayPrice = await cards.readPrice(JOURNEY_PRICE * JOURNEY_NIGHTS);

  await test.step('the list by city, dates and guests shows the hotel and opens it with the same stay', async () => {
    await list.open();
    await list.chooseDestination(journey.city);
    await list.chooseStayNextMonth(JOURNEY_NIGHTS);
    await list.moreGuests.click();
    await list.search.click();
    await list.expectCards([hotel.hotel.name, journey.other.hotel.name]);
    await list
      .locateCard(hotel.hotel.name)
      .getByRole('link', { name: `${JOURNEY_TEXT.view} ${hotel.hotel.name}` })
      .click();
    await hotelPage.expectOpen(hotel.hotel.id, stay, JOURNEY_GUESTS);
    const card = hotelPage.locateRoom(hotel.room.name);
    await expect(card.getByText(buildSpacedPattern(`${nightPrice} / ніч`))).toBeVisible();
    await expect(
      card.getByText(buildSpacedPattern(`${stayPrice} за ${JOURNEY_TEXT.nightsTwo}`))
    ).toBeVisible();
  });

  await test.step('booking asks a visitor to sign in, registration leads back to the same stay', async () => {
    await hotelPage.openAndBook(hotel.room.name);
    await expect(hotelPage.locateAnswer(JOURNEY_TEXT.signInRequired)).toBeVisible();
    await hotelPage
      .locateAnswer(JOURNEY_TEXT.signInRequired)
      .getByRole('link', { name: JOURNEY_TEXT.register })
      .click();
    const registration = buildRegistration();
    const register = new RegisterPage(page);
    await register.register(registration);
    const codeStep = new CodeStepPage(page);
    await codeStep.waitToOpen();
    await codeStep.enterCode(await readRegistrationCode(api, registration.email));
    await hotelPage.expectOpen(hotel.hotel.id, stay, JOURNEY_GUESTS);
    await keepSignedInUser(page, made);
    await expect(hotelPage.dates).toHaveValue(
      await readFormattedStayFromNextMonth(page, {
        locale: PRODUCT_CONFIG.identity.locale,
        nights: JOURNEY_NIGHTS,
      })
    );
    await expect(page.getByRole('group', { name: HOTELS_TEXT.guests })).toContainText(
      JOURNEY_TEXT.guestsTwo
    );
    await expect(hotelPage.locateRoom(hotel.room.name)).toBeVisible();
  });

  await test.step('a phone is asked for, and the booking waits for the hotel', async () => {
    await hotelPage.openAndBook(hotel.room.name);
    const question = hotelPage.locateAnswer(JOURNEY_TEXT.phoneQuestion);
    await question.getByRole('textbox', { name: 'Телефон' }).fill(buildPhone());
    await question.getByRole('button', { name: JOURNEY_TEXT.book, exact: true }).click();
    const booked = hotelPage.locateAnswer(JOURNEY_TEXT.booked);
    await expect(booked).toContainText(JOURNEY_TEXT.waitingForHotel);
    await booked.getByRole('link', { name: JOURNEY_TEXT.bookingsLink }).click();
  });

  await test.step('the upcoming tab holds the booking with its state and the price of the room card', async () => {
    const bookings = new MyBookingsPage(page);
    await expect(bookings.heading).toBeVisible();
    await expect(page.getByRole('tab', { name: JOURNEY_TEXT.upcomingTab })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    const card = bookings.locateCard(hotel.hotel.name);
    await expect(card.getByText(JOURNEY_TEXT.waitingState)).toBeVisible();
    await expect(card.getByText(buildSpacedPattern(stayPrice))).toBeVisible();
  });
});
