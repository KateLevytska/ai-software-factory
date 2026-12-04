import { type Listed, listIds, readBody } from '../support/body.ts';
import { buildAuthHeader, registerCustomer } from '../support/accounts.ts';
import { BookingStatus, createBooking, TEST_PHONE } from '../support/bookings.ts';
import { createRoom } from '../support/catalog.ts';
import { buildStay } from '../support/dates.ts';
import { expect, test } from '../support/fixtures.ts';
import { HttpStatus } from '../support/http-status.ts';
import { readProblem } from '../support/problem.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { RuleId } from '../support/rule-id.ts';

test('B-06 AC-1: a booking of a free room waits for the hotel @BKG-LC-001', async ({
  api,
  customer,
  room,
}) => {
  const stay = buildStay({ fromToday: 20, nights: 2 });
  const response = await api.post('bookings', {
    headers: buildAuthHeader(customer),
    data: { roomId: room.id, ...stay, guests: 2, phone: TEST_PHONE },
  });
  expect(response.status()).toBe(201);
  const booking = await readBody<{ id: string }>(response);
  expect(booking).toMatchObject({ status: BookingStatus.Requested, ...stay, guests: 2 });
  const mine = await readBody<Listed>(
    await api.get('bookings', { headers: buildAuthHeader(customer), params: { tab: 'upcoming' } })
  );
  expect(listIds(mine)).toEqual([booking.id]);
});

test('B-06 AC-2: an overlapping stay of the same room is refused @BKG-INV-001', async ({
  api,
  made,
  customer,
  room,
}) => {
  await createBooking(api, customer, {
    roomId: room.id,
    stay: buildStay({ fromToday: 30, nights: 3 }),
  });
  const other = await registerCustomer(api, made);
  const response = await api.post('bookings', {
    headers: buildAuthHeader(other),
    data: {
      roomId: room.id,
      ...buildStay({ fromToday: 32, nights: 2 }),
      guests: 1,
      phone: TEST_PHONE,
    },
  });
  expect(response.status()).toBe(409);
  expect((await readProblem(response)).rule).toBe(RuleId.BkgInv001);
});

test('B-06 AC-2: a stay starting on the other’s check-out day is taken @BKG-INV-001', async ({
  api,
  customer,
  room,
}) => {
  const first = buildStay({ fromToday: 30, nights: 3 });
  await createBooking(api, customer, { roomId: room.id, stay: first });
  const response = await api.post('bookings', {
    headers: buildAuthHeader(customer),
    data: {
      roomId: room.id,
      checkIn: first.checkOut,
      checkOut: buildStay({ fromToday: 35, nights: 0 }).checkIn,
      guests: 1,
      phone: TEST_PHONE,
    },
  });
  expect(response.status()).toBe(201);
  expect((await readBody(response)).checkIn).toBe(first.checkOut);
});

test('B-06 AC-2: of five parallel bookings of the same nights exactly one is taken @BKG-INV-001', async ({
  api,
  customer,
  room,
}) => {
  const data = {
    roomId: room.id,
    ...buildStay({ fromToday: 50, nights: 2 }),
    guests: 1,
    phone: TEST_PHONE,
  };
  const responses = await Promise.all(
    Array.from({ length: 5 }, () =>
      api.post('bookings', { headers: buildAuthHeader(customer), data })
    )
  );
  expect(responses.map(response => response.status()).sort()).toEqual([201, 409, 409, 409, 409]);
  const refused = responses.find(response => response.status() === Number(HttpStatus.Conflict));
  expect(refused && (await readProblem(refused)).rule).toBe(RuleId.BkgInv001);
});

test('B-06 AC-3: a party above the room’s capacity is refused @BKG-INV-002', async ({
  api,
  customer,
  room,
}) => {
  const response = await api.post('bookings', {
    headers: buildAuthHeader(customer),
    data: {
      roomId: room.id,
      ...buildStay({ fromToday: 20, nights: 2 }),
      guests: room.capacity + 1,
      phone: TEST_PHONE,
    },
  });
  expect(response.status()).toBe(422);
  expect((await readProblem(response)).rule).toBe(RuleId.BkgInv002);
});

test('B-06 AC-4: a stay starting past the booking window is refused @BKG-INV-003', async ({
  api,
  customer,
  room,
}) => {
  const response = await api.post('bookings', {
    headers: buildAuthHeader(customer),
    data: {
      roomId: room.id,
      ...buildStay({ fromToday: PRODUCT_CONFIG.domain.stay.windowDays + 1, nights: 1 }),
      guests: 1,
      phone: TEST_PHONE,
    },
  });
  expect(response.status()).toBe(422);
  expect((await readProblem(response)).rule).toBe(RuleId.BkgInv003);
});

test('B-06 AC-6: a changed booking waits for the hotel again @BKG-LC-002', async ({
  api,
  admin,
  customer,
  hotel,
  room,
}) => {
  const booking = await createBooking(api, customer, {
    roomId: room.id,
    stay: buildStay({ fromToday: 20, nights: 2 }),
  });
  const larger = await createRoom(api, { admin, hotelId: hotel.id, capacity: 4 });
  const stay = buildStay({ fromToday: 22, nights: 3 });
  const response = await api.put(`bookings/${booking.id}`, {
    headers: buildAuthHeader(customer),
    data: { roomId: larger.id, ...stay, guests: 3 },
  });
  expect(response.status()).toBe(200);
  expect(await readBody(response)).toMatchObject({
    status: BookingStatus.Requested,
    roomId: larger.id,
    ...stay,
    guests: 3,
  });
});

test('B-06 AC-7: another customer’s booking is not found @BKG-AUTH-001', async ({
  api,
  made,
  customer,
  room,
}) => {
  const booking = await createBooking(api, customer, {
    roomId: room.id,
    stay: buildStay({ fromToday: 20, nights: 2 }),
  });
  const other = await registerCustomer(api, made);
  const response = await api.get(`bookings/${booking.id}`, { headers: buildAuthHeader(other) });
  expect(response.status()).toBe(404);
  expect((await readProblem(response)).status).toBe(404);
});

test('B-06 AC-8: a cancelled booking keeps its record and frees its nights @BKG-LC-001', async ({
  api,
  made,
  customer,
  room,
}) => {
  const stay = buildStay({ fromToday: 25, nights: 2 });
  const booking = await createBooking(api, customer, { roomId: room.id, stay });
  const cancelled = await api.post(`bookings/${booking.id}/cancel`, {
    headers: buildAuthHeader(customer),
  });
  expect(cancelled.status()).toBe(200);
  expect((await readBody(cancelled)).status).toBe(BookingStatus.Cancelled);
  const other = await registerCustomer(api, made);
  const again = await api.post('bookings', {
    headers: buildAuthHeader(other),
    data: { roomId: room.id, ...stay, guests: 1, phone: TEST_PHONE },
  });
  expect(again.status()).toBe(201);
  expect((await readBody(again)).status).toBe(BookingStatus.Requested);
});
