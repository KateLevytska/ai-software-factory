import { expect } from '@playwright/test';
import { AccountRole } from '../support/accounts.ts';
import { ADMIN_JOURNEY_TEXT } from '../support/admin-journey-texts.ts';
import { buildRoomNightPattern, buildSpacedPattern } from '../support/card-texts.ts';
import { createBrowserUserSession } from '../support/browser-session.ts';
import { buildStay } from '../support/dates.ts';
import { test } from '../support/fixtures/browser.ts';
import { HOTEL_PAGE_TEXT } from '../support/hotel-page-texts.ts';
import { buildHotelSave, buildMapLink, buildRoomSave } from '../support/hotels.ts';
import { readBaseOrigin } from '../support/network.ts';
import { ROOM_GUESTS } from '../support/room-booking.ts';
import { CardsPage } from './cards.page.ts';
import { AdminHotelFormPage } from './admin-hotel-form.page.ts';
import { AdminHotelsPage } from './admin-hotels.page.ts';
import { AdminRoomFormPage } from './admin-room-form.page.ts';
import { AdminRoomsPage } from './admin-rooms.page.ts';
import { HotelPage } from './hotel-page.page.ts';

const ROOM_PRICE = 1200;
const JOURNEY_STAY_NIGHTS = 2;

// The photos and the cover of AC-1 are proved by `F-34 AC-3: a hotel saved with photos shows its
// cover on its page` (q-04-hotel-form.spec.ts): the form's photo queue is the task of F-34.
test('Q-04 AC-1: an admin adds a hotel with a map link and a room; a visitor finds the hotel page with the map and the room @BKG-RES-003', async ({
  page,
  api,
  made,
  browser,
}) => {
  test.setTimeout(120_000);
  const hotelValues = buildHotelSave();
  const roomValues = buildRoomSave();
  const mapLink = buildMapLink(49.84, 24.03);
  await createBrowserUserSession({ page, api, made }, AccountRole.Admin);
  const form = new AdminHotelFormPage(page);
  await form.open();
  await form.createHotel({
    name: hotelValues.name,
    city: 'Львів',
    country: 'Україна',
    stars: '4 зірки',
    description: ADMIN_JOURNEY_TEXT.hotelDescription,
    timeZone: hotelValues.timeZone,
    timeZoneFilter: 'Berlin',
    mapLink,
    amenity: 'Wi-Fi',
  });

  const hotels = new AdminHotelsPage(page);
  const hotelId = await hotels.readHotelId(hotelValues.name);
  made.hotelIds.push(hotelId);
  await hotels.locateRoomsLink(hotelValues.name).click();
  const rooms = new AdminRoomsPage(page);
  await expect(rooms.heading).toBeVisible();
  await rooms.addLink.click();
  const roomForm = new AdminRoomFormPage(page);
  await roomForm.waitToOpen();
  await roomForm.createRoom({
    name: roomValues.name,
    roomsCount: 1,
    capacity: ROOM_GUESTS,
    area: 25,
    price: ROOM_PRICE,
    description: 'Номер',
  });

  const visitor = await browser.newContext({ baseURL: readBaseOrigin() });
  const visitorPage = await visitor.newPage();
  const hotelPage = new HotelPage(visitorPage);
  const stay = buildStay({
    timeZone: hotelValues.timeZone,
    fromToday: 20,
    nights: JOURNEY_STAY_NIGHTS,
  });
  await hotelPage.expectOffered(hotelId, stay, roomValues.name);

  await expect(
    visitorPage.getByRole('heading', { level: 1, name: hotelValues.name })
  ).toBeVisible();
  await expect(visitorPage.getByRole('link', { name: HOTEL_PAGE_TEXT.mapLink })).toHaveAttribute(
    'href',
    mapLink
  );
  const card = hotelPage.locateRoom(roomValues.name);
  const cards = new CardsPage(visitorPage);
  const nightPrice = await cards.readPrice(ROOM_PRICE);
  const stayPrice = await cards.readPrice(ROOM_PRICE * JOURNEY_STAY_NIGHTS);
  await expect(card.getByText(buildRoomNightPattern(nightPrice))).toBeVisible();
  await expect(
    card.getByText(buildSpacedPattern(`${stayPrice} за ${JOURNEY_STAY_NIGHTS} ночі`))
  ).toBeVisible();
  await visitor.close();
});
