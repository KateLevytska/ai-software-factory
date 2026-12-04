import { expect, test } from '../support/fixtures/hotel-page.ts';
import { buildRoomNightPattern, buildSpacedPattern } from '../support/card-texts.ts';
import { PLACEHOLDER_SRC } from '../support/frame-texts.ts';
import {
  SEARCH_GUESTS,
  SHOWCASE_NIGHTS,
  type Showcase,
  type ShowcaseRoom,
} from '../support/hotel-page.ts';
import { CATEGORY_WORDS } from '../support/admin-rooms-texts.ts';
import { CARD_FEATURE_WORDS, FOUND_WORDS } from '../support/hotel-page-texts.ts';
import type { RoomCategory } from '../support/hotels.ts';
import { HotelPage } from './hotel-page.page.ts';

const ROOMS: { label: string; pick: (showcase: Showcase) => ShowcaseRoom }[] = [
  { label: 'the suite', pick: showcase => showcase.suite },
  { label: 'the double', pick: showcase => showcase.doubleAlpha },
];

async function openShowcase(hotelPage: HotelPage, showcase: Showcase): Promise<void> {
  await hotelPage.open(showcase.hotel.id, { ...showcase.stay, guests: SEARCH_GUESTS });
  await hotelPage.waitForFound(FOUND_WORDS[3] ?? '');
}

test('F-21 AC-4: the cards come in the order of the API: cheapest first, then by name', async ({
  page,
  showcase,
}) => {
  const hotelPage = new HotelPage(page);
  await openShowcase(hotelPage, showcase);
  await expect(hotelPage.locateCardNames()).toHaveText([
    showcase.suite.room.name,
    showcase.doubleAlpha.room.name,
    showcase.doubleBeta.room.name,
  ]);
});

for (const row of ROOMS) {
  test(`F-21 AC-4: the card of ${row.label} shows its category`, async ({ page, showcase }) => {
    const { room } = row.pick(showcase);
    const hotelPage = new HotelPage(page);
    await openShowcase(hotelPage, showcase);
    await expect(hotelPage.locateRoom(room.name)).toContainText(
      CATEGORY_WORDS[room.category as RoomCategory]
    );
  });

  test(`F-21 AC-4: the card of ${row.label} shows its rooms, capacity and area`, async ({
    page,
    showcase,
  }) => {
    const picked = row.pick(showcase);
    const hotelPage = new HotelPage(page);
    await openShowcase(hotelPage, showcase);
    await expect(hotelPage.locateRoom(picked.room.name).getByText(picked.facts)).toBeVisible();
  });

  test(`F-21 AC-4: the card of ${row.label} shows its features in words`, async ({
    page,
    showcase,
  }) => {
    const { room } = row.pick(showcase);
    const hotelPage = new HotelPage(page);
    await openShowcase(hotelPage, showcase);
    const card = hotelPage.locateRoom(room.name);
    for (const feature of room.features) {
      await expect(
        card.getByText(CARD_FEATURE_WORDS[feature] ?? feature, { exact: true })
      ).toBeVisible();
    }
  });

  test(`F-21 AC-4: the card of ${row.label} shows the price per night`, async ({
    page,
    showcase,
  }) => {
    const picked = row.pick(showcase);
    const hotelPage = new HotelPage(page);
    await openShowcase(hotelPage, showcase);
    const night = buildRoomNightPattern(await hotelPage.readPrice(picked.night));
    await expect(hotelPage.locateRoom(picked.room.name).getByText(night)).toBeVisible();
  });

  test(`F-21 AC-4: the card of ${row.label} shows the price of the stay`, async ({
    page,
    showcase,
  }) => {
    const picked = row.pick(showcase);
    const hotelPage = new HotelPage(page);
    await openShowcase(hotelPage, showcase);
    const stay = buildSpacedPattern(
      `${await hotelPage.readPrice(picked.night * SHOWCASE_NIGHTS)} за ${SHOWCASE_NIGHTS} ночі`
    );
    await expect(hotelPage.locateRoom(picked.room.name).getByText(stay)).toBeVisible();
  });
}

test('F-21 AC-4: a room with a photo shows that photo on its card', async ({ page, showcase }) => {
  const [photo] = showcase.suite.room.photos;
  const hotelPage = new HotelPage(page);
  await openShowcase(hotelPage, showcase);
  await expect(hotelPage.locateCardPicture(showcase.suite.room.name)).toHaveAttribute(
    'src',
    new RegExp(`/photos/${photo?.id}/`)
  );
});

test('F-21 AC-4: a room without a photo shows the default picture', async ({ page, showcase }) => {
  const hotelPage = new HotelPage(page);
  await openShowcase(hotelPage, showcase);
  await expect(hotelPage.locateCardPicture(showcase.doubleAlpha.room.name)).toHaveAttribute(
    'src',
    PLACEHOLDER_SRC
  );
});
