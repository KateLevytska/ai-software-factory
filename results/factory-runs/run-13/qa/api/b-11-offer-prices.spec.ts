import { buildStay } from '../support/dates.ts';
import { test } from '../support/fixtures/rooms.ts';
import { expect } from '../support/fixtures.ts';
import {
  buildOfferStay,
  fetchFreeRooms,
  listOfferIds,
  OFFER_FROM_TODAY_DAYS,
  OFFER_NIGHTS,
  readFirstOffer,
} from '../support/free-rooms.ts';
import { createRoom } from '../support/hotels.ts';
import { HttpStatus } from '../support/http.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';

const OFFER_CURRENCY = PRODUCT_CONFIG.identity.currency;
// Three times this price is 3000.3 and not 3000.2999999999997 of a float sum.
const AWKWARD_PRICE = 1000.1;
const AWKWARD_TOTAL = 3000.3;

test('B-11 AC-3: the stay price is nights times the price per night @BKG-RES-001', async ({
  api,
  admin,
  hotel,
}) => {
  const room = await createRoom(admin, hotel.id, { pricePerNight: AWKWARD_PRICE });
  const stay = buildOfferStay(hotel.timeZone);

  const { response, offers } = await fetchFreeRooms(api, hotel.id, stay);
  expect(response.status()).toBe(HttpStatus.Ok);
  const offer = readFirstOffer(offers);

  expect(offer.name).toBe(room.name);
  expect(offer.id).toBe(room.id);
  expect(offer.nights).toBe(OFFER_NIGHTS);
  expect(offer.pricePerNight.amount).toBe(AWKWARD_PRICE);
  expect(offer.total.amount).toBe(AWKWARD_TOTAL);
});

test('B-11 AC-3: a stay of one night costs the price per night @BKG-RES-001', async ({
  api,
  admin,
  hotel,
}) => {
  await createRoom(admin, hotel.id, { pricePerNight: AWKWARD_PRICE });
  const stay = buildStay({ fromToday: OFFER_FROM_TODAY_DAYS, nights: 1, timeZone: hotel.timeZone });

  const { response, offers } = await fetchFreeRooms(api, hotel.id, stay);
  expect(response.status()).toBe(HttpStatus.Ok);
  const offer = readFirstOffer(offers);

  expect(offer.nights).toBe(1);
  expect(offer.total.amount).toBe(AWKWARD_PRICE);
});

test('B-11 AC-3: the prices are in the product currency @BKG-RES-001', async ({
  api,
  admin,
  hotel,
}) => {
  await createRoom(admin, hotel.id);
  const stay = buildOfferStay(hotel.timeZone);

  const { response, offers } = await fetchFreeRooms(api, hotel.id, stay);
  expect(response.status()).toBe(HttpStatus.Ok);
  const offer = readFirstOffer(offers);

  expect(offer.pricePerNight.currency).toBe(OFFER_CURRENCY);
  expect(offer.total.currency).toBe(OFFER_CURRENCY);
});

test('B-11 AC-3: the offers are cheapest first @BKG-RES-001', async ({ api, admin, hotel }) => {
  const dear = await createRoom(admin, hotel.id, { pricePerNight: 900 });
  const cheap = await createRoom(admin, hotel.id, { pricePerNight: 300 });
  const middle = await createRoom(admin, hotel.id, { pricePerNight: 600 });
  const stay = buildOfferStay(hotel.timeZone);

  const { response, offers } = await fetchFreeRooms(api, hotel.id, stay);
  expect(response.status()).toBe(HttpStatus.Ok);

  expect(listOfferIds(offers)).toEqual([cheap.id, middle.id, dear.id]);
});

test('B-11 AC-3: rooms of one price are ordered by name @BKG-RES-001', async ({
  api,
  admin,
  hotel,
}) => {
  const second = await createRoom(admin, hotel.id, { pricePerNight: 500, name: 'QA room B' });
  const first = await createRoom(admin, hotel.id, { pricePerNight: 500, name: 'QA room A' });
  const stay = buildOfferStay(hotel.timeZone);

  const { response, offers } = await fetchFreeRooms(api, hotel.id, stay);
  expect(response.status()).toBe(HttpStatus.Ok);

  expect(listOfferIds(offers)).toEqual([first.id, second.id]);
});

test('B-11 AC-3: rooms of one price and one name are ordered by id @BKG-RES-001', async ({
  api,
  admin,
  hotel,
}) => {
  const one = await createRoom(admin, hotel.id, { pricePerNight: 500, name: 'QA room same' });
  const other = await createRoom(admin, hotel.id, { pricePerNight: 500, name: 'QA room same' });
  const stay = buildOfferStay(hotel.timeZone);

  const { response, offers } = await fetchFreeRooms(api, hotel.id, stay);
  expect(response.status()).toBe(HttpStatus.Ok);

  expect(listOfferIds(offers)).toEqual([one.id, other.id].sort());
});
