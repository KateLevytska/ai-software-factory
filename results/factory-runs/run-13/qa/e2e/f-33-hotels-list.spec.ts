import { mergeTests, type Locator } from '@playwright/test';
import { expect, test as browser } from '../support/fixtures/browser.ts';
import { test as hotels } from '../support/fixtures/hotels.ts';
import { createNumberedHotels, buildNumberedName } from '../support/admin-hotels.ts';
import {
  ADMIN_HOTELS_NEW_ROUTE,
  ADMIN_HOTELS_TEXT,
  buildHotelFormRoute,
  buildHotelRoomsRoute,
  buildHotelsCount,
  buildRoomsCount,
  buildStarsCount,
} from '../support/admin-hotels-texts.ts';
import { buildHotelPrefix, createHotel, createRoom, type AdminHotel } from '../support/hotels.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { AdminHotelsPage } from './admin-hotels.page.ts';

const test = mergeTests(browser, hotels);

const SHOWN_STARS = 4;
const ROOMS_OF_HOTEL = 2;
const HOTELS_PAGE_SIZE = PRODUCT_CONFIG.domain.pages.hotels;

test('F-33 AC-1: a row shows the hotel name, its place, its stars and its number of rooms', async ({
  page,
  api,
  made,
  desk,
}) => {
  const hotel = await createHotel(api, desk, { name: buildHotelPrefix(), stars: SHOWN_STARS });
  for (let room = 0; room < ROOMS_OF_HOTEL; room++)
    await createRoom({ api, token: desk.token }, hotel.id);
  const admin = new AdminHotelsPage(page);
  await admin.openAsAdminShowing({ api, made }, hotel.name);

  const row = admin.locateRow(hotel.name);
  await expect(row).toBeVisible();
  await expect(row.getByText(`${hotel.city}, ${hotel.country}`, { exact: true })).toBeVisible();
  await expect(row.getByText(buildStarsCount(SHOWN_STARS), { exact: true })).toBeVisible();
  await expect(row.getByText(buildRoomsCount(ROOMS_OF_HOTEL), { exact: true })).toBeVisible();
});

test('F-33 AC-1: the page has one h1 and each hotel name is an h2', async ({
  page,
  api,
  made,
  desk,
}) => {
  const hotel = await createHotel(api, desk);
  const admin = new AdminHotelsPage(page);
  await admin.openAsAdminShowing({ api, made }, hotel.name);

  await expect(admin.locateRow(hotel.name)).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await expect(admin.heading).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: hotel.name, exact: true })
  ).toBeVisible();
});

test('F-33 AC-1: the hotels are listed by name, not in the order they were added', async ({
  page,
  api,
  made,
  desk,
}) => {
  const prefix = buildHotelPrefix();
  const names = ['C', 'A', 'B'].map(suffix => `${prefix} ${suffix}`);
  for (const name of names) await createHotel(api, desk, { name });
  const admin = new AdminHotelsPage(page);
  await admin.openAsAdminShowing({ api, made }, prefix);

  await expect(admin.rows).toHaveCount(names.length);
  await expect(admin.locateNames()).toHaveText([`${prefix} A`, `${prefix} B`, `${prefix} C`]);
});

test('F-33 AC-1: the first page holds a page of hotels and the count is of all of them', async ({
  page,
  api,
  made,
  desk,
}) => {
  const prefix = buildHotelPrefix();
  const total = HOTELS_PAGE_SIZE + 1;
  await createNumberedHotels({ api, desk }, prefix, total);
  const admin = new AdminHotelsPage(page);
  await admin.openAsAdminShowing({ api, made }, prefix);

  await expect(admin.rows).toHaveCount(HOTELS_PAGE_SIZE);
  await expect(admin.locateCount(buildHotelsCount(total))).toBeVisible();
  const firstPage = Array.from({ length: HOTELS_PAGE_SIZE }, (_, index) =>
    buildNumberedName(prefix, index + 1)
  );
  await expect(admin.locateNames()).toHaveText(firstPage);
  await expect(admin.previousPage).toBeDisabled();
});

test('F-33 AC-1: the next page holds the rest and the previous one brings the first back', async ({
  page,
  api,
  made,
  desk,
}) => {
  const prefix = buildHotelPrefix();
  await createNumberedHotels({ api, desk }, prefix, HOTELS_PAGE_SIZE + 1);
  const admin = new AdminHotelsPage(page);
  await admin.openAsAdminShowing({ api, made }, prefix);
  await expect(admin.rows).toHaveCount(HOTELS_PAGE_SIZE);

  await admin.nextPage.click();
  await expect(admin.rows).toHaveCount(1);
  await expect(admin.locateNames()).toHaveText([buildNumberedName(prefix, HOTELS_PAGE_SIZE + 1)]);
  await expect(admin.nextPage).toBeDisabled();

  await admin.previousPage.click();
  await expect(admin.rows).toHaveCount(HOTELS_PAGE_SIZE);
  await expect(admin.locateNames().first()).toHaveText(buildNumberedName(prefix, 1));
});

interface Way {
  name: string;
  locate: (admin: AdminHotelsPage, hotel: AdminHotel) => Locator;
  route: (hotel: AdminHotel) => string;
}

/** The ways out of the page: to add a hotel, to change one, to its rooms. */
const WAYS: Way[] = [
  {
    name: ADMIN_HOTELS_TEXT.add,
    locate: admin => admin.addLink,
    route: () => ADMIN_HOTELS_NEW_ROUTE,
  },
  {
    name: ADMIN_HOTELS_TEXT.change,
    locate: (admin, hotel) => admin.locateChangeLink(hotel.name),
    route: hotel => buildHotelFormRoute(hotel.id),
  },
  {
    name: ADMIN_HOTELS_TEXT.rooms,
    locate: (admin, hotel) => admin.locateRoomsLink(hotel.name),
    route: hotel => buildHotelRoomsRoute(hotel.id),
  },
];

for (const way of WAYS) {
  test(`F-33 AC-1: «${way.name}» leads to its page`, async ({ page, api, made, desk }) => {
    const hotel = await createHotel(api, desk);
    const admin = new AdminHotelsPage(page);
    await admin.openAsAdminShowing({ api, made }, hotel.name);
    await expect(admin.locateRow(hotel.name)).toBeVisible();

    await way.locate(admin, hotel).click();
    await expect(page).toHaveURL(way.route(hotel));
  });
}

test('F-33 AC-1: a row has the actions to its rooms, to change it and to delete it, and no archive', async ({
  page,
  api,
  made,
  desk,
}) => {
  const hotel = await createHotel(api, desk);
  const admin = new AdminHotelsPage(page);
  await admin.openAsAdminShowing({ api, made }, hotel.name);

  const row = admin.locateRow(hotel.name);
  await expect(row).toBeVisible();
  await expect(row.getByRole('link')).toHaveText([
    ADMIN_HOTELS_TEXT.rooms,
    ADMIN_HOTELS_TEXT.change,
  ]);
  await expect(row.getByRole('button')).toHaveText([ADMIN_HOTELS_TEXT.remove]);
  await expect(page.getByRole('main').getByText(/архів/i)).toHaveCount(0);
});
