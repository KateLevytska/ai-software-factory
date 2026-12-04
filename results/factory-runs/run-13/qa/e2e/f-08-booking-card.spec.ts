import { expect, test } from '@playwright/test';
import { CardsPage } from './cards.page.ts';
import {
  BOOKING_ACTION,
  BOOKING_DATES,
  BOOKING_GUESTS,
  BOOKING_CARD_NIGHTS,
  BOOKING_PLACE,
  buildSpacedPattern,
  ROOM_STAY_AMOUNT,
  BOOKING_STATE,
  BookingCardSample,
  CardSection,
  DESK_ACTION,
  DESK_CUSTOMER,
  DESK_PHONE,
  DESK_ROOM,
  HOTEL_NAME,
} from '../support/card-texts.ts';

test('F-08 AC-1: the gallery shows the customer card and the desk card', async ({ page }) => {
  const cards = new CardsPage(page);
  await cards.open();
  await expect(cards.locateVariantHeading(CardSection.BookingCard, 'default')).toBeVisible();
  await expect(cards.locateVariantHeading(CardSection.BookingCard, 'desk')).toBeVisible();
  await expect(cards.locateCards(CardSection.BookingCard)).toHaveCount(2);
});

test('F-08 AC-1: the customer booking card shows the hotel, the city and the photo', async ({
  page,
}) => {
  const cards = new CardsPage(page);
  await cards.open();
  const card = cards.locateCard(CardSection.BookingCard, BookingCardSample.Customer);
  await expect(card.getByRole('heading', { level: 3, name: HOTEL_NAME })).toBeVisible();
  await expect(card.getByText(BOOKING_PLACE, { exact: true })).toBeVisible();
  await expect(card.getByRole('img', { name: HOTEL_NAME })).toBeVisible();
});

test('F-08 AC-1: the customer booking card shows the dates with the nights, and the guests', async ({
  page,
}) => {
  const cards = new CardsPage(page);
  await cards.open();
  const card = cards.locateCard(CardSection.BookingCard, BookingCardSample.Customer);
  await expect(card.getByText(`${BOOKING_DATES} · ${BOOKING_CARD_NIGHTS}`)).toBeVisible();
  await expect(card.getByText(BOOKING_GUESTS, { exact: true })).toBeVisible();
});

test('F-08 AC-1: the customer booking card shows its state and its price', async ({ page }) => {
  const cards = new CardsPage(page);
  await cards.open();
  const card = cards.locateCard(CardSection.BookingCard, BookingCardSample.Customer);
  await expect(card.getByText(BOOKING_STATE, { exact: true })).toBeVisible();
  await expect(
    card.getByText(buildSpacedPattern(await cards.readPrice(ROOM_STAY_AMOUNT)))
  ).toBeVisible();
});

test('F-08 AC-1: the customer booking card has «Деталі» as a link', async ({ page }) => {
  const cards = new CardsPage(page);
  await cards.open();
  const link = cards
    .locateCard(CardSection.BookingCard, BookingCardSample.Customer)
    .getByRole('link', { name: BOOKING_ACTION, exact: true });
  await expect(link).toHaveAttribute('href', /^\/\S*/);
});

test('F-08 AC-1: the desk booking card shows the state, then the period with the nights as its heading', async ({
  page,
}) => {
  const cards = new CardsPage(page);
  await cards.open();
  const card = cards.locateCard(CardSection.BookingCard, BookingCardSample.Desk);
  await expect(card.getByText(BOOKING_STATE, { exact: true })).toBeVisible();
  await expect(
    card.getByRole('heading', { level: 3, name: `${BOOKING_DATES} · ${BOOKING_CARD_NIGHTS}` })
  ).toBeVisible();
});

test('F-08 AC-1: the desk booking card lists the room, the guests, the customer and the phone on lines of their own', async ({
  page,
}) => {
  const cards = new CardsPage(page);
  await cards.open();
  await expect(
    cards.locateCard(CardSection.BookingCard, BookingCardSample.Desk).getByRole('listitem')
  ).toHaveText([DESK_ROOM, BOOKING_GUESTS, DESK_CUSTOMER, DESK_PHONE]);
});

test('F-08 AC-1: the desk booking card has no hotel photo and has its action', async ({ page }) => {
  const cards = new CardsPage(page);
  await cards.open();
  const card = cards.locateCard(CardSection.BookingCard, BookingCardSample.Desk);
  await expect(card.getByRole('button', { name: DESK_ACTION, exact: true })).toBeVisible();
  // a photo drawn in the desk card would be a picture with a name or, by default, a decorative one: neither is there
  await expect(card.getByRole('img')).toHaveCount(0);
  await expect(cards.locateDecorativePicture(card)).toHaveCount(0);
});
