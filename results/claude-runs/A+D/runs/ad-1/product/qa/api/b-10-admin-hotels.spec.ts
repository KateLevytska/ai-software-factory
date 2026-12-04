import { type Listed, readBody } from '../support/body.ts';
import { buildAuthHeader } from '../support/accounts.ts';
import { createBooking } from '../support/bookings.ts';
import { buildHotelInput, buildMapLink } from '../support/catalog.ts';
import { buildStay } from '../support/dates.ts';
import { expect, test } from '../support/fixtures.ts';
import { listProblemFields, readProblem } from '../support/problem.ts';
import { RuleId } from '../support/rule-id.ts';

const PLACE = { latitude: 49.8397, longitude: 24.0297 };

test('B-10 AC-1: a hotel keeps its zone and the coordinates of its map link @BKG-RES-003', async ({
  api,
  made,
  admin,
}) => {
  const response = await api.post('admin/hotels', {
    headers: buildAuthHeader(admin),
    data: { ...buildHotelInput(), mapLink: buildMapLink(PLACE) },
  });
  expect(response.status()).toBe(201);
  const created = await readBody<{ id: string }>(response);
  made.hotelIds.push(created.id);
  expect(created).toMatchObject({
    timeZone: 'Europe/Kyiv',
    mapLink: buildMapLink(PLACE),
    ...PLACE,
  });
});

test('B-10 AC-1: an unknown time zone is refused at its field @BKG-RES-003', async ({
  api,
  admin,
}) => {
  const response = await api.post('admin/hotels', {
    headers: buildAuthHeader(admin),
    data: { ...buildHotelInput(), timeZone: 'Europe/Atlantis' },
  });
  expect(response.status()).toBe(422);
  expect(await listProblemFields(response)).toEqual(['timeZone']);
});

test('B-10 AC-1: a link without a place is refused at its field @BKG-RES-003', async ({
  api,
  admin,
}) => {
  const response = await api.post('admin/hotels', {
    headers: buildAuthHeader(admin),
    data: { ...buildHotelInput(), mapLink: buildMapLink() },
  });
  expect(response.status()).toBe(422);
  expect(await listProblemFields(response)).toEqual(['mapLink']);
});

test('B-10 AC-1: the hotel’s receptionist is saved with it @BKG-STAFF-001', async ({
  api,
  admin,
  hotel,
  receptionist,
}) => {
  const response = await api.get(`admin/hotels/${hotel.id}`, { headers: buildAuthHeader(admin) });
  expect(response.status()).toBe(200);
  expect((await readBody(response)).receptionistIds).toEqual([receptionist.id]);
});

test('B-10 AC-4: a room with a booking not yet over is not deleted @BKG-RES-003', async ({
  api,
  admin,
  customer,
  room,
}) => {
  await createBooking(api, customer, {
    roomId: room.id,
    stay: buildStay({ fromToday: 20, nights: 2 }),
  });
  const response = await api.delete(`admin/rooms/${room.id}`, { headers: buildAuthHeader(admin) });
  expect(response.status()).toBe(409);
  expect((await readProblem(response)).rule).toBe(RuleId.BkgRes003);
});

test('B-10 AC-4: a hotel with a booking not yet over is not deleted @BKG-RES-003', async ({
  api,
  admin,
  customer,
  hotel,
  room,
}) => {
  await createBooking(api, customer, {
    roomId: room.id,
    stay: buildStay({ fromToday: 20, nights: 2 }),
  });
  const response = await api.delete(`admin/hotels/${hotel.id}`, {
    headers: buildAuthHeader(admin),
  });
  expect(response.status()).toBe(409);
  expect((await readProblem(response)).rule).toBe(RuleId.BkgRes003);
});

test('B-10 AC-4: a room without bookings is deleted and offered no more @BKG-RES-003', async ({
  api,
  admin,
  hotel,
  room,
}) => {
  const response = await api.delete(`admin/rooms/${room.id}`, { headers: buildAuthHeader(admin) });
  expect(response.status()).toBe(204);
  const rooms = await api.get(`admin/hotels/${hotel.id}/rooms`, {
    headers: buildAuthHeader(admin),
  });
  expect((await readBody<Listed>(rooms)).items).toEqual([]);
});

test('B-10 AC-5: a customer cannot add a hotel @BKG-AUTH-001', async ({ api, customer }) => {
  const response = await api.post('admin/hotels', {
    headers: buildAuthHeader(customer),
    data: buildHotelInput(),
  });
  expect(response.status()).toBe(403);
  expect((await readProblem(response)).status).toBe(403);
});
