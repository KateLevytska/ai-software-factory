import { type Listed, listIds, readBody } from '../support/body.ts';
import { buildAuthHeader, createReceptionist, registerCustomer } from '../support/accounts.ts';
import { BookingStatus, createBooking } from '../support/bookings.ts';
import { createHotel, createRoom } from '../support/catalog.ts';
import { buildStay } from '../support/dates.ts';
import { expect, test } from '../support/fixtures.ts';
import { listProblemFields, readProblem } from '../support/problem.ts';
import { RuleId } from '../support/rule-id.ts';

test('B-08 AC-1: a receptionist sees the bookings of their hotel @BKG-DESK-001', async ({
  api,
  receptionist,
  awaiting,
}) => {
  const booking = awaiting;
  const response = await api.get('desk/bookings', { headers: buildAuthHeader(receptionist) });
  expect(response.status()).toBe(200);
  const list = await readBody<Listed>(response);
  expect(listIds(list)).toEqual([booking.id]);
  expect(list.items[0]?.['guest']).toMatchObject({ kind: 'CUSTOMER', firstName: 'Олена' });
});

test('B-08 AC-1: a booking of another hotel is not found at the desk @BKG-DESK-001 @BKG-AUTH-001', async ({
  api,
  made,
  admin,
  awaiting,
}) => {
  const booking = awaiting;
  const otherHotel = await createHotel(api, made, { admin });
  const stranger = await createReceptionist(api, made, otherHotel.id);
  const response = await api.get(`desk/bookings/${booking.id}`, {
    headers: buildAuthHeader(stranger),
  });
  expect(response.status()).toBe(404);
  expect((await readProblem(response)).status).toBe(404);
});

test('B-08 AC-1: a period keeps only the stays that overlap it @BKG-DESK-001', async ({
  api,
  customer,
  room,
  receptionist,
}) => {
  const near = await createBooking(api, customer, {
    roomId: room.id,
    stay: buildStay({ fromToday: 10, nights: 2 }),
  });
  await createBooking(api, customer, {
    roomId: room.id,
    stay: buildStay({ fromToday: 40, nights: 2 }),
  });
  const response = await api.get('desk/bookings', {
    headers: buildAuthHeader(receptionist),
    params: { ...buildStay({ fromToday: 9, nights: 3 }) },
  });
  expect(response.status()).toBe(200);
  expect(listIds(await readBody<Listed>(response))).toEqual([near.id]);
});

test('B-08 AC-2: a receptionist confirms an awaiting booking @BKG-LC-001', async ({
  api,
  receptionist,
  awaiting,
}) => {
  const booking = awaiting;
  const response = await api.post(`desk/bookings/${booking.id}/confirm`, {
    headers: buildAuthHeader(receptionist),
  });
  expect(response.status()).toBe(200);
  expect((await readBody(response)).status).toBe(BookingStatus.Confirmed);
});

test('B-08 AC-2: a rejection without a reason is refused @BKG-DESK-001', async ({
  api,
  receptionist,
  awaiting,
}) => {
  const booking = awaiting;
  const response = await api.post(`desk/bookings/${booking.id}/reject`, {
    headers: buildAuthHeader(receptionist),
    data: { reason: '  ' },
  });
  expect(response.status()).toBe(422);
  expect(await listProblemFields(response)).toEqual(['reason']);
});

test('B-08 AC-2: a confirmed booking cannot be rejected @BKG-LC-001', async ({
  api,
  receptionist,
  awaiting,
}) => {
  const booking = awaiting;
  await api.post(`desk/bookings/${booking.id}/confirm`, { headers: buildAuthHeader(receptionist) });
  const response = await api.post(`desk/bookings/${booking.id}/reject`, {
    headers: buildAuthHeader(receptionist),
    data: { reason: 'Ремонт' },
  });
  expect(response.status()).toBe(409);
  expect((await readProblem(response)).rule).toBe(RuleId.BkgLc001);
});

test('B-08 AC-3: a change by the desk keeps the booking confirmed @BKG-LC-002', async ({
  api,
  room,
  receptionist,
  awaiting,
}) => {
  const booking = awaiting;
  const confirmed = await api.post(`desk/bookings/${booking.id}/confirm`, {
    headers: buildAuthHeader(receptionist),
  });
  expect(confirmed.status()).toBe(200);
  const stay = buildStay({ fromToday: 16, nights: 3 });
  const response = await api.put(`desk/bookings/${booking.id}`, {
    headers: buildAuthHeader(receptionist),
    data: { roomId: room.id, ...stay, guests: 2 },
  });
  expect(response.status()).toBe(200);
  expect(await readBody(response)).toMatchObject({
    status: BookingStatus.Confirmed,
    ...stay,
    guests: 2,
  });
});

test('B-08 AC-4: a booking for a visitor starts confirmed @BKG-DESK-001', async ({
  api,
  room,
  receptionist,
}) => {
  const response = await api.post('desk/bookings', {
    headers: buildAuthHeader(receptionist),
    data: {
      roomId: room.id,
      ...buildStay({ fromToday: 12, nights: 1 }),
      guests: 1,
      visitor: { firstName: 'Іван', lastName: 'Петренко', phone: '+380501112233' },
    },
  });
  expect(response.status()).toBe(201);
  expect(await readBody(response)).toMatchObject({
    status: BookingStatus.Confirmed,
    guest: { kind: 'VISITOR', firstName: 'Іван', lastName: 'Петренко', phone: '+380501112233' },
  });
});

test('B-08 AC-4: a booking for a customer by e-mail is theirs @BKG-DESK-001 @BKG-AUTH-001', async ({
  api,
  made,
  room,
  receptionist,
}) => {
  const guest = await registerCustomer(api, made);
  const response = await api.post('desk/bookings', {
    headers: buildAuthHeader(receptionist),
    data: {
      roomId: room.id,
      ...buildStay({ fromToday: 12, nights: 1 }),
      guests: 1,
      customerEmail: guest.email,
    },
  });
  expect(response.status()).toBe(201);
  const booking = await readBody<{ id: string }>(response);
  const own = await api.get(`bookings/${booking.id}`, { headers: buildAuthHeader(guest) });
  expect(own.status()).toBe(200);
  expect((await readBody(own)).status).toBe(BookingStatus.Confirmed);
});

test('B-08 AC-4: the desk cannot book a room of another hotel @BKG-DESK-001', async ({
  api,
  made,
  admin,
  room,
}) => {
  const otherHotel = await createHotel(api, made, { admin });
  const stranger = await createReceptionist(api, made, otherHotel.id);
  await createRoom(api, { admin, hotelId: otherHotel.id });
  const response = await api.post('desk/bookings', {
    headers: buildAuthHeader(stranger),
    data: {
      roomId: room.id,
      ...buildStay({ fromToday: 12, nights: 1 }),
      guests: 1,
      visitor: { firstName: 'Іван', lastName: 'Петренко', phone: '+380501112233' },
    },
  });
  expect(response.status()).toBe(403);
  expect((await readProblem(response)).rule).toBe(RuleId.BkgDesk001);
});
