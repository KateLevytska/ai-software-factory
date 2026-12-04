import type { APIRequestContext, APIResponse } from '@playwright/test';
import { generateUnknownId } from '../support/accounts.ts';
import { addDays, buildStay } from '../support/dates.ts';
import { test } from '../support/fixtures/rooms.ts';
import { expect } from '../support/fixtures.ts';
import {
  buildOfferStay,
  buildTestBooking,
  OFFER_FROM_TODAY_DAYS,
  OFFER_NIGHTS,
  sendTestBookingOnce,
  createTestBooking,
  StoredStatus,
} from '../support/free-rooms.ts';
import { createRoom, type Caller } from '../support/hotels.ts';
import { hasStatus, HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { RuleId } from '../support/rule-id.ts';

const PRICE = 1500.5;
const CAPACITY = 2;
const RACERS = 2;
const LOAD_ROOMS = 10;
const LOAD_ROUNDS = 3;
const RACE_TIMEOUT_MS = 30_000;
const PAST_DAYS = -40;

interface CreatedBooking {
  id: string;
  status: string;
  price: { amount: number; currency: string };
}

interface BookingFixtures {
  api: APIRequestContext;
  admin: Caller;
  hotel: { id: string; timeZone: string };
}

/** Adds a room of the CAPACITY and sends a booking of its offer stay for that many guests. */
async function sendGuestsBooking(fixtures: BookingFixtures, guests: number): Promise<APIResponse> {
  const room = await createRoom(fixtures.admin, fixtures.hotel.id, { capacity: CAPACITY });
  const stay = buildOfferStay(fixtures.hotel.timeZone);
  return sendTestBookingOnce(fixtures.api, buildTestBooking(room.id, { ...stay, guests }));
}

test('B-11 AC-6: a booking of a free stay is created with its status and price @BKG-INV-001', async ({
  api,
  admin,
  hotel,
}) => {
  const room = await createRoom(admin, hotel.id, { pricePerNight: PRICE, capacity: CAPACITY });
  const stay = buildOfferStay(hotel.timeZone);

  const response = await sendTestBookingOnce(api, buildTestBooking(room.id, stay));

  expect(response.status()).toBe(HttpStatus.Created);
  const booking = (await response.json()) as CreatedBooking;
  expect(booking.id).toBeTruthy();
  expect(booking.status).toBe('CONFIRMED');
  expect(booking.price).toEqual({
    amount: PRICE * OFFER_NIGHTS,
    currency: PRODUCT_CONFIG.identity.currency,
  });
});

test('B-11 AC-6: a stay that overlaps an active booking of the room is 409 @BKG-INV-001', async ({
  api,
  admin,
  hotel,
}) => {
  const room = await createRoom(admin, hotel.id);
  const stay = buildOfferStay(hotel.timeZone);
  await createTestBooking(api, room.id, stay);
  const overlapping = {
    ...stay,
    checkIn: addDays(stay.checkIn, 2),
    checkOut: addDays(stay.checkOut, 2),
  };

  const response = await sendTestBookingOnce(api, buildTestBooking(room.id, overlapping));

  expect(response.status()).toBe(HttpStatus.Conflict);
  expect((await readProblem(response)).rule).toBe(RuleId.BkgInv001);
});

test('B-11 AC-6: a stay that ends on the check-in day of a booking is created @BKG-INV-001', async ({
  api,
  admin,
  hotel,
}) => {
  const room = await createRoom(admin, hotel.id);
  const stay = buildOfferStay(hotel.timeZone);
  await createTestBooking(api, room.id, stay);
  const before = { checkIn: addDays(stay.checkIn, -2), checkOut: stay.checkIn };

  const response = await sendTestBookingOnce(api, buildTestBooking(room.id, before));

  expect(response.status()).toBe(HttpStatus.Created);
  expect(((await response.json()) as CreatedBooking).status).toBe('CONFIRMED');
});

test('B-11 AC-6: a stay that starts on the check-out day of a booking is created @BKG-INV-001', async ({
  api,
  admin,
  hotel,
}) => {
  const room = await createRoom(admin, hotel.id);
  const stay = buildOfferStay(hotel.timeZone);
  await createTestBooking(api, room.id, stay);
  const after = { checkIn: stay.checkOut, checkOut: addDays(stay.checkOut, 2) };

  const response = await sendTestBookingOnce(api, buildTestBooking(room.id, after));

  expect(response.status()).toBe(HttpStatus.Created);
  expect(((await response.json()) as CreatedBooking).status).toBe('CONFIRMED');
});

test('B-11 AC-6: a cancelled booking does not block its stay @BKG-INV-001', async ({
  api,
  admin,
  hotel,
}) => {
  const room = await createRoom(admin, hotel.id);
  const stay = buildOfferStay(hotel.timeZone);
  await createTestBooking(api, room.id, { ...stay, status: StoredStatus.Cancelled });

  const response = await sendTestBookingOnce(api, buildTestBooking(room.id, stay));

  expect(response.status()).toBe(HttpStatus.Created);
  expect(((await response.json()) as CreatedBooking).id).toBeTruthy();
});

test('B-11 AC-6: two parallel bookings of one stay create exactly one @BKG-INV-001', async ({
  api,
  admin,
  hotel,
}) => {
  test.setTimeout(RACE_TIMEOUT_MS);
  const room = await createRoom(admin, hotel.id);
  const stay = buildOfferStay(hotel.timeZone);

  const responses = await Promise.all(
    Array.from({ length: RACERS }, () => sendTestBookingOnce(api, buildTestBooking(room.id, stay)))
  );

  expect(responses.map(response => response.status()).sort()).toEqual([
    HttpStatus.Created,
    HttpStatus.Conflict,
  ]);
  const refused = responses.find(response => hasStatus(response, HttpStatus.Conflict));
  expect((await readProblem(refused!)).rule).toBe(RuleId.BkgInv001);
});

test('B-11 AC-6: more guests than the capacity is 422 naming the guests @BKG-INV-002', async ({
  api,
  admin,
  hotel,
}) => {
  const response = await sendGuestsBooking({ api, admin, hotel }, CAPACITY + 1);

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  const problem = await readProblem(response);
  expect(problem.rule).toBe(RuleId.BkgInv002);
  expect(listProblemFields(problem)).toEqual(['guests']);
  expect(problem.detail).toMatch(new RegExp(`\\b${CAPACITY}\\b`));
});

test('B-11 AC-6: as many guests as the capacity is created @BKG-INV-002', async ({
  api,
  admin,
  hotel,
}) => {
  const response = await sendGuestsBooking({ api, admin, hotel }, CAPACITY);

  expect(response.status()).toBe(HttpStatus.Created);
  expect(((await response.json()) as CreatedBooking).status).toBe('CONFIRMED');
});

test('B-11 AC-6: a room nobody made is 404', async ({ api, hotel }) => {
  const stay = buildOfferStay(hotel.timeZone);

  const response = await sendTestBookingOnce(api, buildTestBooking(generateUnknownId(), stay));

  expect(response.status()).toBe(HttpStatus.NotFound);
  expect((await readProblem(response)).status).toBe(HttpStatus.NotFound);
});

test('B-11 AC-6: a stay in the past is created: test support takes any dates', async ({
  api,
  admin,
  hotel,
}) => {
  const room = await createRoom(admin, hotel.id);
  const stay = buildStay({ fromToday: PAST_DAYS, nights: OFFER_NIGHTS, timeZone: hotel.timeZone });

  const response = await sendTestBookingOnce(api, buildTestBooking(room.id, stay));

  expect(response.status()).toBe(HttpStatus.Created);
  expect(((await response.json()) as CreatedBooking).id).toBeTruthy();
});

test('B-11 AC-6: bookings of free stays made in parallel are created without a server error @BKG-INV-001', async ({
  api,
  admin,
  hotel,
}) => {
  test.setTimeout(RACE_TIMEOUT_MS);
  const rooms = await Promise.all(
    Array.from({ length: LOAD_ROOMS }, () => createRoom(admin, hotel.id))
  );
  const statuses: number[] = [];
  const ids: string[] = [];

  for (let round = 0; round < LOAD_ROUNDS; round++) {
    const stay = buildStay({
      fromToday: OFFER_FROM_TODAY_DAYS + round * OFFER_NIGHTS,
      nights: OFFER_NIGHTS,
      timeZone: hotel.timeZone,
    });
    const responses = await Promise.all(
      rooms.map(room => sendTestBookingOnce(api, buildTestBooking(room.id, stay)))
    );
    statuses.push(...responses.map(response => response.status()));
    for (const response of responses.filter(created => hasStatus(created, HttpStatus.Created)))
      ids.push(((await response.json()) as CreatedBooking).id);
  }

  expect(statuses).toEqual(statuses.map(() => HttpStatus.Created));
  expect(new Set(ids).size).toBe(LOAD_ROOMS * LOAD_ROUNDS);
});
