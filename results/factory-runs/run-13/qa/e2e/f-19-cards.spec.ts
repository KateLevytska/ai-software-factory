import { expect } from '@playwright/test';
import { CardsPage } from './cards.page.ts';
import { HotelsPage } from './hotels.page.ts';
import { buildHotelPricePattern } from '../support/card-texts.ts';
import { test } from '../support/fixtures/hotels-list.ts';
import { createBookableRoom } from '../support/bookings.ts';
import { buildHotelPrefix, createRoom } from '../support/hotels.ts';
import { buildIsoStayFromNextMonth } from '../support/dates.ts';
import { buildCityName, createListedHotel, SAMPLE_SPEC } from '../support/hotels-list.ts';
import {
  AMENITY_WORDS,
  CARD_AMENITIES_MAX,
  HOTELS_TEXT,
  ListParam,
  SEARCH_NIGHTS,
} from '../support/hotels-list-texts.ts';
import { readLoadedWidth } from '../support/layout.ts';
import { buildPhoto, createPhoto, PhotoFormat } from '../support/photos.ts';
import { createReviews } from '../support/reviews.ts';
import { createSignedInCustomer } from '../support/profile.ts';
import { PLACEHOLDER_PICTURE } from '../support/card-texts.ts';

test('F-19 AC-3: a card shows the name, the city and the country', async ({ page, catalog }) => {
  const list = new HotelsPage(page);
  await list.open({ [ListParam.City]: catalog.city });
  const card = list.locateCard(catalog.alpha.name);
  await expect(card.getByText(`${catalog.city}, Ukraine`)).toBeVisible();
});

const STAR_WORDS = [
  { hotel: 'alpha', words: '3 зірки' },
  { hotel: 'charlie', words: '5 зірок' },
  { hotel: 'delta', words: '2 зірки' },
] as const;

for (const row of STAR_WORDS) {
  test(`F-19 AC-3: the ${row.hotel} card shows its stars as «${row.words}»`, async ({
    page,
    catalog,
  }) => {
    const list = new HotelsPage(page);
    await list.open({ [ListParam.City]: catalog.city });
    await expect(list.locateCard(catalog[row.hotel].name).getByText(row.words)).toBeVisible();
  });
}

const AMENITY_CARDS = [
  { hotel: 'alpha', shown: [AMENITY_WORDS.wifi] },
  { hotel: 'bravo', shown: [AMENITY_WORDS.wifi, AMENITY_WORDS.pool] },
  { hotel: 'charlie', shown: [AMENITY_WORDS.wifi, AMENITY_WORDS.pool] },
] as const;

for (const row of AMENITY_CARDS) {
  test(`F-19 AC-3: the ${row.hotel} card shows at most ${CARD_AMENITIES_MAX} amenities`, async ({
    page,
    catalog,
  }) => {
    const list = new HotelsPage(page);
    await list.open({ [ListParam.City]: catalog.city });
    const items = list.locateCard(catalog[row.hotel].name).getByRole('listitem');
    await expect(items).toHaveText([...row.shown]);
  });
}

test('F-19 AC-3: the price from is the lowest night of the hotel written by the shared formatter', async ({
  page,
  catalog,
  admin,
}) => {
  const lowest = 700;
  await createRoom(admin, catalog.alpha.id, { pricePerNight: lowest });
  const list = new HotelsPage(page);
  await list.open({ [ListParam.City]: catalog.city });
  const price = await new CardsPage(page).readPrice(lowest);
  await expect(
    list.locateCard(catalog.alpha.name).getByText(buildHotelPricePattern(price))
  ).toBeVisible();
  const bravoPrice = await new CardsPage(page).readPrice(catalog.bravo.price);
  await expect(
    list.locateCard(catalog.bravo.name).getByText(buildHotelPricePattern(bravoPrice))
  ).toBeVisible();
});

test('F-19 AC-3: a hotel without a photo shows the default picture', async ({ page, catalog }) => {
  const list = new HotelsPage(page);
  await list.open({ [ListParam.City]: catalog.city });
  const picture = new CardsPage(page).locateDecorativePicture(list.locateCard(catalog.alpha.name));
  await expect(picture).toHaveAttribute('src', PLACEHOLDER_PICTURE);
});

test('F-19 AC-3: a hotel with a photo shows it', async ({ page, admin, made, api }) => {
  const photo = await createPhoto(
    api,
    { token: admin.token ?? '', made },
    buildPhoto(PhotoFormat.Png)
  );
  const hotel = await createListedHotel(admin, made, {
    city: buildCityName(),
    name: `QA photo ${photo.id}`,
    spec: { ...SAMPLE_SPEC, photoIds: [photo.id] },
  });
  const list = new HotelsPage(page);
  await list.open({ [ListParam.HotelId]: hotel.id });
  const picture = new CardsPage(page).locateDecorativePicture(list.locateCard(hotel.name));
  await expect(picture).not.toHaveAttribute('src', PLACEHOLDER_PICTURE);
  await expect.poll(() => readLoadedWidth(picture)).toBeGreaterThan(0);
});

test('F-19 AC-3: a hotel with reviews shows its score and their number', async ({
  page,
  admin,
  made,
  api,
}) => {
  const stayRoom = await createBookableRoom(admin, made, {
    hotel: { name: `${buildHotelPrefix()} scored` },
  });
  const customer = await createSignedInCustomer(api, made);
  await createReviews(api, { stayRoom, customer }, [{ rating: 5 }, { rating: 4 }]);
  const list = new HotelsPage(page);
  await list.open({ [ListParam.HotelId]: stayRoom.hotel.id });
  const card = list.locateCard(stayRoom.hotel.name);
  await expect(card.getByText('4,5')).toBeVisible();
  await expect(card.getByText(/2\sвідгуки/)).toBeVisible();
});

test('F-19 AC-3: a hotel without reviews shows no score', async ({ page, catalog }) => {
  const list = new HotelsPage(page);
  await list.open({ [ListParam.City]: catalog.city });
  await expect(list.locateCard(catalog.alpha.name).getByText(/відгук/)).toHaveCount(0);
  await expect(list.locateCard(catalog.alpha.name).getByText('3 зірки')).toBeVisible();
});

const GUESTS_ASKED = 2;

test('F-19 AC-3: a card opens the hotel with the same dates and guests', async ({
  page,
  catalog,
}) => {
  const stay = buildIsoStayFromNextMonth(SEARCH_NIGHTS);
  const list = new HotelsPage(page);
  await list.open({
    [ListParam.City]: catalog.city,
    [ListParam.CheckIn]: stay.checkIn,
    [ListParam.CheckOut]: stay.checkOut,
    [ListParam.Guests]: String(GUESTS_ASKED),
  });
  await expect(list.cards).toHaveCount(catalog.inOrder.length);
  const link = list.locateCard(catalog.alpha.name).getByRole('link', { name: HOTELS_TEXT.view });
  await expect(link).toHaveAttribute(
    'href',
    `/hotels/${catalog.alpha.id}?checkIn=${stay.checkIn}&checkOut=${stay.checkOut}&guests=${GUESTS_ASKED}`
  );
  await link.click();
  await expect(page).toHaveURL(new RegExp(`/hotels/${catalog.alpha.id}\\?`));
});
