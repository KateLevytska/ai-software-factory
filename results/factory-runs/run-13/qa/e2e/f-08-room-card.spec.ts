import { expect, test } from '@playwright/test';
import { CardsPage } from './cards.page.ts';
import {
  AMENITIES,
  AmenityVariant,
  CardSection,
  ROOM_ACTION,
  ROOM_CATEGORY,
  ROOM_FACTS,
  ROOM_NAME,
  buildRoomNightPattern,
  ROOM_NIGHT_AMOUNT,
  buildRoomStayPattern,
  ROOM_STAY_AMOUNT,
} from '../support/card-texts.ts';

test('F-08 AC-1: the gallery shows one room card with its name as a heading', async ({ page }) => {
  const cards = new CardsPage(page);
  await cards.open();
  await expect(cards.locateCards(CardSection.RoomCard)).toHaveCount(1);
  await expect(
    cards.locateCard(CardSection.RoomCard, 0).getByRole('heading', { level: 3, name: ROOM_NAME })
  ).toBeVisible();
});

test('F-08 AC-1: the room card shows the category and the facts', async ({ page }) => {
  const cards = new CardsPage(page);
  await cards.open();
  const card = cards.locateCard(CardSection.RoomCard, 0);
  await expect(card.getByText(ROOM_CATEGORY, { exact: true })).toBeVisible();
  await expect(card.getByText(ROOM_FACTS, { exact: true })).toBeVisible();
});

test('F-08 AC-1: the room card lists its features', async ({ page }) => {
  const cards = new CardsPage(page);
  await cards.open();
  await expect(cards.locateCard(CardSection.RoomCard, 0).getByRole('listitem')).toHaveText([
    ...AMENITIES[AmenityVariant.Features],
  ]);
});

test('F-08 AC-1: the room card shows the price per night and the price for the stay', async ({
  page,
}) => {
  const cards = new CardsPage(page);
  await cards.open();
  const card = cards.locateCard(CardSection.RoomCard, 0);
  await expect(
    card.getByText(buildRoomNightPattern(await cards.readPrice(ROOM_NIGHT_AMOUNT)))
  ).toBeVisible();
  await expect(
    card.getByText(buildRoomStayPattern(await cards.readPrice(ROOM_STAY_AMOUNT)))
  ).toBeVisible();
});

test('F-08 AC-1: the room card has «Забронювати» as its action', async ({ page }) => {
  const cards = new CardsPage(page);
  await cards.open();
  await expect(
    cards
      .locateCard(CardSection.RoomCard, 0)
      .getByRole('button', { name: ROOM_ACTION, exact: true })
  ).toBeVisible();
});
