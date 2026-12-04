import { mergeTests } from '@playwright/test';
import { expect, test as browser } from '../support/fixtures/browser.ts';
import { test as roomsFixture } from '../support/fixtures/rooms.ts';
import { AccountRole } from '../support/accounts.ts';
import { buildHotelRoomsRoute } from '../support/admin-hotels-texts.ts';
import {
  buildAreaText,
  buildNewRoomRoute,
  buildNightPricePattern,
  buildRoomFormRoute,
  buildRoomsTotal,
  CATEGORY_WORDS,
} from '../support/admin-rooms-texts.ts';
import { readBrowserPrice } from '../support/prices.ts';
import { buildGuestsText } from '../support/reception-texts.ts';
import { AppRoute } from '../support/routes.ts';
import { buildRoomSave, createRoom, RoomCategory } from '../support/hotels.ts';
import { AdminRoomsPage } from './admin-rooms.page.ts';

const test = mergeTests(browser, roomsFixture);

const ROW_ACTIONS = 2;
const LIST_PRICE_DIGITS = 2;
const LISTED_ROOM = { capacity: 3, area: 30, pricePerNight: 1500.5, category: RoomCategory.Suite };

test('F-35 AC-1: a row shows the room name, category, guests, area and the price per night', async ({
  page,
  api,
  made,
  admin,
  hotel,
}) => {
  const room = await createRoom(admin, hotel.id, LISTED_ROOM);
  const rooms = new AdminRoomsPage(page);
  await rooms.openAsAdmin({ api, made }, hotel.id);

  const row = rooms.locateRow(room.name);
  await expect(row).toBeVisible();
  await expect(row.getByText(CATEGORY_WORDS[LISTED_ROOM.category], { exact: true })).toBeVisible();
  await expect(row.getByText(buildGuestsText(LISTED_ROOM.capacity), { exact: true })).toBeVisible();
  await expect(row.getByText(buildAreaText(LISTED_ROOM.area), { exact: true })).toBeVisible();
  await expect(
    row.getByText(
      buildNightPricePattern(
        await readBrowserPrice(page, LISTED_ROOM.pricePerNight, LIST_PRICE_DIGITS)
      )
    )
  ).toBeVisible();
});

test('F-35 AC-1: the head names the hotel and counts its rooms', async ({
  page,
  api,
  made,
  admin,
  hotel,
}) => {
  await createRoom(admin, hotel.id);
  await createRoom(admin, hotel.id);
  const rooms = new AdminRoomsPage(page);
  await rooms.openAsAdmin({ api, made }, hotel.id);

  await expect(rooms.heading).toBeVisible();
  await expect(page.getByRole('main').getByText(hotel.name, { exact: true })).toBeVisible();
  await expect(rooms.count).toHaveText(buildRoomsTotal(2));
});

test('F-35 AC-1: the rooms are listed by name', async ({ page, api, made, admin, hotel }) => {
  const prefix = buildRoomSave().name;
  const second = await createRoom(admin, hotel.id, { name: `${prefix} B` });
  const first = await createRoom(admin, hotel.id, { name: `${prefix} A` });
  const rooms = new AdminRoomsPage(page);
  await rooms.openAsAdmin({ api, made }, hotel.id);

  await expect(rooms.locateNames()).toHaveText([first.name, second.name]);
});

test('F-35 AC-1: the page has one h1 and each room name is an h2', async ({
  page,
  api,
  made,
  admin,
  hotel,
}) => {
  const room = await createRoom(admin, hotel.id);
  const rooms = new AdminRoomsPage(page);
  await rooms.openAsAdmin({ api, made }, hotel.id);

  await expect(rooms.locateRow(room.name)).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await expect(rooms.locateNames()).toHaveText([room.name]);
});

test('F-35 AC-1: a row offers «Змінити» and «Видалити» and no archive', async ({
  page,
  api,
  made,
  admin,
  hotel,
}) => {
  const room = await createRoom(admin, hotel.id);
  const rooms = new AdminRoomsPage(page);
  await rooms.openAsAdmin({ api, made }, hotel.id);

  const row = rooms.locateRow(room.name);
  await expect(rooms.locateChangeLink(room.name)).toBeVisible();
  await expect(rooms.locateRemoveButton(room.name)).toBeVisible();
  await expect(row.getByRole('link').or(row.getByRole('button'))).toHaveCount(ROW_ACTIONS);
  await expect(page.getByRole('main').getByText(/архів/i)).toHaveCount(0);
});

test('F-35 AC-1: «Додати» leads to the form of a new room of this hotel', async ({
  page,
  api,
  made,
  hotel,
}) => {
  const rooms = new AdminRoomsPage(page);
  await rooms.openAsAdmin({ api, made }, hotel.id);

  await rooms.addLink.click();

  await expect(page).toHaveURL(buildNewRoomRoute(hotel.id));
});

test('F-35 AC-1: «Змінити» leads to the form of that room', async ({
  page,
  api,
  made,
  admin,
  hotel,
}) => {
  const room = await createRoom(admin, hotel.id);
  const rooms = new AdminRoomsPage(page);
  await rooms.openAsAdmin({ api, made }, hotel.id);

  await rooms.locateChangeLink(room.name).click();

  await expect(page).toHaveURL(buildRoomFormRoute(room.id));
});

test('F-35 AC-1: «Готелі» leads back to the list of hotels', async ({
  page,
  api,
  made,
  admin,
  hotel,
}) => {
  await createRoom(admin, hotel.id);
  const rooms = new AdminRoomsPage(page);
  await rooms.openAsAdmin({ api, made }, hotel.id);

  await rooms.backLink.click();

  await expect(page).toHaveURL(AppRoute.AdminHotels);
});

test('F-35 AC-1: a hotel without rooms shows the empty state with «Додати»', async ({
  page,
  api,
  made,
  hotel,
}) => {
  const rooms = new AdminRoomsPage(page);
  await rooms.openAsAdmin({ api, made }, hotel.id);

  await expect(rooms.emptyTitle).toBeVisible();
  await expect(rooms.rows).toHaveCount(0);
  await expect(rooms.addLink.first()).toBeVisible();
});

test('F-35 AC-1: a failed read shows a message and «Повторити» loads the rooms', async ({
  page,
  api,
  made,
  admin,
  hotel,
}) => {
  const room = await createRoom(admin, hotel.id);
  const rooms = new AdminRoomsPage(page);
  await rooms.failNextListRequest(hotel.id);
  await rooms.openAsAdmin({ api, made }, hotel.id);
  await expect(rooms.errorState).toBeVisible();
  await expect(rooms.rows).toHaveCount(0);

  await rooms.retry.click();

  await expect(rooms.locateRow(room.name)).toBeVisible();
  await expect(rooms.errorState).toHaveCount(0);
});

test('F-35 AC-1: a customer is not shown the hotel’s rooms @BKG-AUTH-001', async ({
  page,
  api,
  made,
  admin,
  hotel,
}) => {
  const room = await createRoom(admin, hotel.id);
  const rooms = new AdminRoomsPage(page);
  await rooms.openAs({ api, made }, AccountRole.Customer, hotel.id);

  await expect(page).not.toHaveURL(buildHotelRoomsRoute(hotel.id));
  await expect(rooms.heading).toHaveCount(0);
  await expect(page.getByText(room.name)).toHaveCount(0);
});
