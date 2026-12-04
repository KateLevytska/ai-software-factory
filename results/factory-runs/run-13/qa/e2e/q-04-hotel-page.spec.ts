import { expect, mergeTests } from '@playwright/test';
import { GUESTS_WORDS, HOTEL_PAGE_TEXT } from '../support/hotel-page-texts.ts';
import { buildStarsCount } from '../support/admin-hotels-texts.ts';
import { createBookableRoom } from '../support/bookings.ts';
import { buildRoomNightPattern, buildSpacedPattern } from '../support/card-texts.ts';
import { JOURNEY_TEXT } from '../support/customer-journey-texts.ts';
import { formatScore } from '../support/customer-journey.ts';
import { buildStay } from '../support/dates.ts';
import { test as browser } from '../support/fixtures/browser.ts';
import { test as rooms } from '../support/fixtures/rooms.ts';
import { createOwnedHotel, createRoom, RoomCategory } from '../support/hotels.ts';
import { recordApiRequests } from '../support/network.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { createSignedInCustomer } from '../support/profile.ts';
import { createReviews } from '../support/reviews.ts';
import { buildOpenPhotoName } from '../support/photos-texts.ts';
import { VIEWER_NAME } from '../support/photo-texts.ts';
import { ListParam } from '../support/hotels-list-texts.ts';
import { CardsPage } from './cards.page.ts';
import { HotelPage } from './hotel-page.page.ts';

const test = mergeTests(browser, rooms);

const PAGE_STAY_FROM_TODAY = 20;
const PAGE_STAY_NIGHTS = 2;
const PAGE_GUESTS = 2;
const REVIEW_RATING = 4;
const ROOM_LOW_PRICE = 700;
const ROOM_HIGH_PRICE = 1900;
const SAMPLE_ROOM_AREA_M2 = 25;
const SAMPLE_ROOM_FACTS = [
  '1 кімната',
  GUESTS_WORDS[PAGE_GUESTS],
  `${SAMPLE_ROOM_AREA_M2} м²`,
].join(' · ');
const RETRY = 'Повторити';
const NO_DATES = 'Оберіть дати';

test("F-21 AC-1: the page shows the hotel's name, stars, place, description, amenity and its map link @BKG-RES-001", async ({
  page,
  admin,
  made,
}) => {
  const hotel = await createOwnedHotel(admin, made, { amenities: ['wifi'] });
  await page.goto(`/hotels/${hotel.id}`);

  await expect(page.getByRole('heading', { level: 1, name: hotel.name })).toBeVisible();
  await expect(page.getByText(buildStarsCount(hotel.stars), { exact: true })).toBeVisible();
  await expect(page.getByText(`${hotel.city}, ${hotel.country}`, { exact: true })).toBeVisible();
  await expect(page.getByText(hotel.description, { exact: true })).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: 'Wi-Fi' })).toBeVisible();
  const map = page.getByRole('link', { name: HOTEL_PAGE_TEXT.mapLink });
  await expect(map).toHaveAttribute('href', hotel.mapLink);
  await expect(map).toHaveAttribute('target', '_blank');
});

test('F-21 AC-1: the score shows with one decimal when the hotel has a review @BKG-REV-001', async ({
  page,
  api,
  admin,
  made,
}) => {
  const stayRoom = await createBookableRoom(admin, made);
  const customer = await createSignedInCustomer(api, made);
  await createReviews(api, { stayRoom, customer }, [{ rating: REVIEW_RATING }]);
  await page.goto(`/hotels/${stayRoom.hotel.id}`);

  await expect(page.getByText(formatScore(REVIEW_RATING), { exact: true })).toBeVisible();
});

test('F-21 AC-1: no score shows when the hotel has no review @BKG-REV-001', async ({
  page,
  admin,
  made,
}) => {
  const hotel = await createOwnedHotel(admin, made);
  await page.goto(`/hotels/${hotel.id}`);

  await expect(page.getByRole('heading', { level: 1, name: hotel.name })).toBeVisible();
  await expect(page.getByText(/^\d[,.]\d$/)).toHaveCount(0);
});

test('F-21 AC-3: the stay, guests and category in the address fill the search and the search keeps them in the address @BKG-RES-001', async ({
  page,
  admin,
  made,
}) => {
  const { hotel, room } = await createBookableRoom(admin, made, {
    room: { capacity: PAGE_GUESTS + 2 },
  });
  const hotelPage = new HotelPage(page);
  const stay = buildStay({
    timeZone: hotel.timeZone,
    fromToday: PAGE_STAY_FROM_TODAY,
    nights: PAGE_STAY_NIGHTS,
  });
  await hotelPage.open(hotel.id, stay, PAGE_GUESTS);
  await expect(page.getByRole('group', { name: 'Гості' })).toContainText(JOURNEY_TEXT.guestsTwo);

  await page.getByRole('group', { name: 'Гості' }).getByRole('button', { name: 'Більше' }).click();
  await page.getByRole('group', { name: 'Номери' }).getByRole('button', { name: 'Більше' }).click();
  await page.getByRole('button', { name: JOURNEY_TEXT.searchAgain, exact: true }).click();

  await expect(page).toHaveURL(url => {
    const query = url.searchParams;
    return (
      query.get(ListParam.CheckIn) === stay.checkIn &&
      query.get(ListParam.CheckOut) === stay.checkOut &&
      query.get(ListParam.Guests) === String(PAGE_GUESTS + 1) &&
      query.has('rooms')
    );
  });
  await expect(hotelPage.locateRoom(room.name)).toBeVisible();
});

test('F-21 AC-4: a room card shows its facts and both prices, the rooms in the order of the API @BKG-RES-001', async ({
  page,
  admin,
  made,
}) => {
  const dear = await createBookableRoom(admin, made, { room: { pricePerNight: ROOM_HIGH_PRICE } });
  const cheap = await createRoom(admin, dear.hotel.id, { pricePerNight: ROOM_LOW_PRICE });
  const hotelPage = new HotelPage(page);
  const stay = buildStay({
    timeZone: dear.hotel.timeZone,
    fromToday: PAGE_STAY_FROM_TODAY,
    nights: PAGE_STAY_NIGHTS,
  });
  await hotelPage.expectOffered(dear.hotel.id, stay, dear.room.name);

  const cards = new CardsPage(page);
  const card = hotelPage.locateRoom(dear.room.name);
  await expect(card.getByText(SAMPLE_ROOM_FACTS, { exact: true })).toBeVisible();
  await expect(
    card.getByText(buildRoomNightPattern(await cards.readPrice(ROOM_HIGH_PRICE)))
  ).toBeVisible();
  await expect(
    card.getByText(
      buildSpacedPattern(
        `${await cards.readPrice(ROOM_HIGH_PRICE * PAGE_STAY_NIGHTS)} за ${JOURNEY_TEXT.nightsTwo}`
      )
    )
  ).toBeVisible();
  await expect(hotelPage.rooms.getByRole('heading', { level: 3 })).toHaveText([
    cheap.name,
    dear.room.name,
  ]);
});

test('F-21 AC-5: a stay past the booking window shows its reason at the dates and sends no request @BKG-INV-003', async ({
  page,
  admin,
  made,
}) => {
  const hotel = await createOwnedHotel(admin, made);
  const hotelPage = new HotelPage(page);
  const requests = recordApiRequests(page);
  const stay = buildStay({
    timeZone: hotel.timeZone,
    fromToday: PRODUCT_CONFIG.domain.stay.windowDays + 1,
    nights: PAGE_STAY_NIGHTS,
  });
  await hotelPage.open(hotel.id, stay, PAGE_GUESTS);

  await expect(hotelPage.dates).toHaveAttribute('aria-invalid', 'true');
  await expect(hotelPage.noRooms).toHaveCount(0);
  expect(requests.filter(request => request.path === `/hotels/${hotel.id}/rooms`)).toEqual([]);
});

test('F-21 AC-5: no free room says so and suggests changing the dates @BKG-INV-001', async ({
  page,
  admin,
  made,
}) => {
  const hotel = await createOwnedHotel(admin, made);
  const stay = buildStay({
    timeZone: hotel.timeZone,
    fromToday: PAGE_STAY_FROM_TODAY,
    nights: PAGE_STAY_NIGHTS,
  });
  await new HotelPage(page).open(hotel.id, stay, PAGE_GUESTS);

  await expect(page.getByRole('status').filter({ hasText: JOURNEY_TEXT.noRooms })).toContainText(
    /дат/i
  );
});

test('F-21 AC-5: a failed request of the rooms shows a retry that loads them @BKG-RES-001', async ({
  page,
  admin,
  made,
}) => {
  const { hotel, room } = await createBookableRoom(admin, made);
  await page.route(`**/hotels/${hotel.id}/rooms?*`, route => route.fulfill({ status: 500 }), {
    times: 1,
  });
  const stay = buildStay({
    timeZone: hotel.timeZone,
    fromToday: PAGE_STAY_FROM_TODAY,
    nights: PAGE_STAY_NIGHTS,
  });
  const hotelPage = new HotelPage(page);
  await hotelPage.open(hotel.id, stay, PAGE_GUESTS);

  await expect(hotelPage.locateRoom(room.name)).toHaveCount(0);
  await page.getByRole('button', { name: RETRY }).click();
  await expect(hotelPage.locateRoom(room.name)).toBeVisible();
});

test('F-21 AC-5: a page opened without dates asks to choose them and sends no search @BKG-RES-001', async ({
  page,
  admin,
  made,
}) => {
  const hotel = await createOwnedHotel(admin, made);
  const requests = recordApiRequests(page);
  await page.goto(`/hotels/${hotel.id}`);

  await expect(page.getByText(NO_DATES)).toBeVisible();
  expect(requests.filter(request => request.path === `/hotels/${hotel.id}/rooms`)).toEqual([]);
});

test('F-21 AC-6: a pressed photo opens the viewer at itself', async ({
  page,
  admin,
  made,
  createFreePhotoId,
}) => {
  const photoIds = [
    await createFreePhotoId(),
    await createFreePhotoId(),
    await createFreePhotoId(),
  ];
  const hotel = await createOwnedHotel(admin, made, { photoIds });
  await page.goto(`/hotels/${hotel.id}`);
  await page.getByRole('button', { name: buildOpenPhotoName(2) }).click();

  const viewer = page.getByRole('dialog', { name: VIEWER_NAME, exact: true });
  await expect(viewer).toBeVisible();
  await expect(viewer.getByText(/^2 \/ 3$/)).toBeVisible();
});

test('F-21 AC-6: a hotel with one photo has one place for it and a hotel with none has no photo to press', async ({
  page,
  admin,
  made,
  createFreePhotoId,
}) => {
  const withOne = await createOwnedHotel(admin, made, { photoIds: [await createFreePhotoId()] });
  const withNone = await createOwnedHotel(admin, made);
  await page.goto(`/hotels/${withOne.id}`);
  await expect(page.getByRole('button', { name: buildOpenPhotoName(1) })).toBeVisible();
  await expect(page.getByRole('button', { name: buildOpenPhotoName(2) })).toHaveCount(0);

  await page.goto(`/hotels/${withNone.id}`);
  await expect(page.getByRole('heading', { level: 1, name: withNone.name })).toBeVisible();
  await expect(page.getByRole('button', { name: buildOpenPhotoName(1) })).toHaveCount(0);
});

test('F-21 AC-3: the category chosen is kept in the address and only the rooms of it are offered @BKG-RES-001', async ({
  page,
  admin,
  made,
}) => {
  const first = await createBookableRoom(admin, made, { room: { category: RoomCategory.Single } });
  const suite = await createRoom(admin, first.hotel.id, { category: RoomCategory.Suite });
  const hotelPage = new HotelPage(page);
  const stay = buildStay({
    timeZone: first.hotel.timeZone,
    fromToday: PAGE_STAY_FROM_TODAY,
    nights: PAGE_STAY_NIGHTS,
  });
  await hotelPage.expectOffered(first.hotel.id, stay, first.room.name);
  await page.getByRole('combobox', { name: 'Категорія' }).click();
  await page.getByRole('option').filter({ hasNotText: 'Усі категорії' }).last().click();
  await page.getByRole('button', { name: JOURNEY_TEXT.searchAgain, exact: true }).click();

  await expect(page).toHaveURL(url => url.searchParams.has('category'));
  await expect(hotelPage.rooms.getByRole('heading', { level: 3 })).toHaveCount(1);
  await expect(hotelPage.locateRoom(suite.name)).toBeVisible();
  await expect(hotelPage.locateRoom(first.room.name)).toHaveCount(0);
});
