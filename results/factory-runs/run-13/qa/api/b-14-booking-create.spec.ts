import { generateUnknownId } from '../support/accounts.ts';
import {
  buildBookingBody,
  buildHotelStay,
  changeRoomPrice,
  createBooking,
  DEFAULT_NIGHTS,
  readBooking,
  readBookingBody,
  sendBookingCreate,
  sendBookingRead,
} from '../support/bookings.ts';
import { test } from '../support/fixtures/bookings.ts';
import { expect } from '../support/fixtures.ts';
import { HttpStatus, readProblem } from '../support/http.ts';
import { expectWebClientAllowed, PREFLIGHT_OK_BELOW, sendPreflight } from '../support/network.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { createSignedInCustomer } from '../support/profile.ts';

const BOOKED_NIGHTS = DEFAULT_NIGHTS + 1;
const FIRST_PRICE = 1500.5;
const NEW_PRICE = 2000;
const EXPECTED_CURRENCY = PRODUCT_CONFIG.identity.currency;

const CORS_OPERATIONS = [
  { name: 'POST /bookings', path: 'bookings', method: 'POST' },
  { name: 'GET /bookings/{id}', path: 'bookings/any-booking', method: 'GET' },
];

test('B-14 AC-1: a free room is booked: 201 with a REQUESTED booking of the stay, the room and the hotel @BKG-LC-001 @BKG-RES-001', async ({
  api,
  customer,
  stayRoom,
}) => {
  const stay = buildHotelStay(stayRoom.hotel, 30, BOOKED_NIGHTS);

  const response = await sendBookingCreate(
    api,
    customer.accessToken,
    buildBookingBody(stayRoom.room.id, stay, { guests: 2 })
  );

  expect(response.status(), await response.text()).toBe(HttpStatus.Created);
  expect(await readBookingBody(response)).toMatchObject({
    status: 'REQUESTED',
    checkIn: stay.checkIn,
    checkOut: stay.checkOut,
    nights: BOOKED_NIGHTS,
    guests: 2,
    rejectionReason: null,
    hasReview: false,
    hotel: { id: stayRoom.hotel.id, name: stayRoom.hotel.name, deleted: false },
    room: { id: stayRoom.room.id, name: stayRoom.room.name },
  });
});

test('B-14 AC-1: the booking is readable by its customer at GET /bookings/{id}, as it was answered @BKG-AUTH-001', async ({
  api,
  customer,
  stayRoom,
}) => {
  const created = await createBooking(
    api,
    customer.accessToken,
    buildBookingBody(stayRoom.room.id, buildHotelStay(stayRoom.hotel, 30, BOOKED_NIGHTS))
  );

  const response = await sendBookingRead(api, customer.accessToken, created.id);

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(await readBookingBody(response)).toEqual(created);
});

test("B-14 AC-1: another customer's booking is answered 404 and stays readable by its own customer @BKG-AUTH-001", async ({
  api,
  made,
  customer,
  stayRoom,
}) => {
  const created = await createBooking(
    api,
    customer.accessToken,
    buildBookingBody(stayRoom.room.id, buildHotelStay(stayRoom.hotel, 30, BOOKED_NIGHTS))
  );
  const other = await createSignedInCustomer(api, made);

  const response = await sendBookingRead(api, other.accessToken, created.id);

  expect(response.status()).toBe(HttpStatus.NotFound);
  expect((await readProblem(response)).status).toBe(HttpStatus.NotFound);
  expect(await readBooking(api, customer.accessToken, created.id)).toEqual(created);
});

test('B-14 AC-1: a booking nobody made is answered 404', async ({ api, customer }) => {
  const response = await sendBookingRead(api, customer.accessToken, generateUnknownId());

  expect(response.status()).toBe(HttpStatus.NotFound);
  expect((await readProblem(response)).status).toBe(HttpStatus.NotFound);
});

for (const operation of CORS_OPERATIONS) {
  test(`B-14 AC-1: the web client may send ${operation.name}`, async ({ api }) => {
    const preflight = await sendPreflight(api, operation.path, operation.method);

    expect(preflight.status()).toBeLessThan(PREFLIGHT_OK_BELOW);
    expectWebClientAllowed(preflight, operation.method);
  });
}

const PRICE_ROWS = [
  { name: 'is nights × the price per night', priceBefore: undefined, perNight: FIRST_PRICE },
  {
    name: 'is the new price per night when the price changed before the booking',
    priceBefore: NEW_PRICE,
    perNight: NEW_PRICE,
  },
];

for (const row of PRICE_ROWS) {
  test(`B-14 AC-2: the price ${row.name}, in the product currency`, async ({
    api,
    admin,
    customer,
    stayRoom,
  }) => {
    expect(stayRoom.room.pricePerNight.amount).toBe(FIRST_PRICE);
    if (row.priceBefore !== undefined) await changeRoomPrice(admin, stayRoom.room, row.priceBefore);

    const response = await sendBookingCreate(
      api,
      customer.accessToken,
      buildBookingBody(stayRoom.room.id, buildHotelStay(stayRoom.hotel, 30, BOOKED_NIGHTS))
    );

    expect(response.status(), await response.text()).toBe(HttpStatus.Created);
    expect((await readBookingBody(response)).price).toEqual({
      amount: BOOKED_NIGHTS * row.perNight,
      currency: EXPECTED_CURRENCY,
    });
  });
}

test("B-14 AC-2: the price stays the same after the room's price changes", async ({
  api,
  admin,
  customer,
  stayRoom,
}) => {
  const created = await createBooking(
    api,
    customer.accessToken,
    buildBookingBody(stayRoom.room.id, buildHotelStay(stayRoom.hotel, 30, BOOKED_NIGHTS))
  );

  await changeRoomPrice(admin, stayRoom.room, NEW_PRICE);

  const response = await sendBookingRead(api, customer.accessToken, created.id);
  expect(response.status()).toBe(HttpStatus.Ok);
  expect((await readBookingBody(response)).price).toEqual({
    amount: BOOKED_NIGHTS * FIRST_PRICE,
    currency: EXPECTED_CURRENCY,
  });
});
