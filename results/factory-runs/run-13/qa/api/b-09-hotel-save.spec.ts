import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/hotels.ts';
import {
  buildHotelSave,
  buildMapLink,
  countHotelsNamed,
  createHotel,
  createReceptionist,
  listIds,
  readHotel,
  readSavedHotel,
  sendHotelCreate,
  sendHotelRead,
  sendHotelUpdate,
} from '../support/hotels.ts';
import { generateUnknownId } from '../support/accounts.ts';
import { HttpStatus, readProblem } from '../support/http.ts';
import { expectWebClientAllowed, PREFLIGHT_OK_BELOW, sendPreflight } from '../support/network.ts';
import { buildPhoto, createPhoto, PhotoFormat } from '../support/photos.ts';

const CORS_ROWS = [
  { operation: 'POST /admin/hotels', method: 'POST', path: 'admin/hotels' },
  {
    operation: 'PUT /admin/hotels/{id}',
    method: 'PUT',
    path: 'admin/hotels/00000000-0000-4000-8000-000000000000',
  },
];

test('B-09 AC-1: a saved hotel is answered 201 with the values sent, and GET returns the same @BKG-RES-001', async ({
  api,
  desk,
}) => {
  const receptionist = await createReceptionist(api, desk);
  const data = buildHotelSave({
    receptionistIds: [receptionist.id],
    city: 'Berlin',
    country: 'Germany',
    stars: 5,
    description: 'A quiet hotel by the river',
    amenities: ['wifi', 'pool', 'spa'],
    timeZone: 'America/New_York',
    checkInTime: '15:30',
    mapLink: buildMapLink(52.52, 13.405),
  });

  const response = await sendHotelCreate(api, desk.token, data);

  expect(response.status()).toBe(HttpStatus.Created);
  const created = await readSavedHotel(response, desk.hotels);
  expect(created).toMatchObject({
    name: data.name,
    city: 'Berlin',
    country: 'Germany',
    stars: 5,
    description: 'A quiet hotel by the river',
    timeZone: 'America/New_York',
    checkInTime: '15:30',
    mapLink: data.mapLink,
    photos: [],
  });
  expect(created.receptionists.map(item => [item.id, item.email])).toEqual([
    [receptionist.id, receptionist.email],
  ]);
  expect([...created.amenities].sort()).toEqual(['pool', 'spa', 'wifi']);
  expect(await readHotel(api, desk.token, created.id)).toEqual(created);
});

test('B-09 AC-1: the hotel is saved with its photos in the order sent', async ({ api, desk }) => {
  const photoIds = [];
  for (const format of Object.values(PhotoFormat))
    photoIds.push((await createPhoto(api, desk, buildPhoto(format))).id);
  const reversed = [...photoIds].reverse();

  const response = await sendHotelCreate(api, desk.token, buildHotelSave({ photoIds: reversed }));

  expect(response.status()).toBe(HttpStatus.Created);
  const hotel = await readSavedHotel(response, desk.hotels);
  expect(listIds(hotel.photos)).toEqual(reversed);
  expect(listIds((await readHotel(api, desk.token, hotel.id)).photos)).toEqual(reversed);
});

test('B-09 AC-1: PUT saves the changed values and the new order of the photos, keeping the id', async ({
  api,
  desk,
}) => {
  const first = await createPhoto(api, desk, buildPhoto(PhotoFormat.Png));
  const second = await createPhoto(api, desk, buildPhoto(PhotoFormat.Jpeg));
  const hotel = await createHotel(api, desk, { photoIds: [first.id, second.id] });
  const changes = buildHotelSave({
    city: 'Odesa',
    country: 'Ukraine',
    stars: 1,
    description: '',
    amenities: ['parking'],
    timeZone: 'Asia/Tokyo',
    checkInTime: '12:00',
    mapLink: buildMapLink(46.48, 30.72),
    photoIds: [second.id, first.id],
  });

  const response = await sendHotelUpdate(api, { token: desk.token, hotelId: hotel.id }, changes);

  expect(response.status()).toBe(HttpStatus.Ok);
  const saved = await readHotel(api, desk.token, hotel.id);
  expect(await response.json()).toEqual(saved);
  expect(saved).toMatchObject({
    id: hotel.id,
    name: changes.name,
    city: 'Odesa',
    stars: 1,
    description: '',
    amenities: ['parking'],
    timeZone: 'Asia/Tokyo',
    checkInTime: '12:00',
    mapLink: changes.mapLink,
    location: { latitude: 46.48, longitude: 30.72 },
  });
  expect(listIds(saved.photos)).toEqual([second.id, first.id]);
  expect(await countHotelsNamed(api, desk.token, changes.name)).toBe(1);
});

test('B-09 AC-1: GET of an unknown hotel is answered 404', async ({ api, desk }) => {
  const response = await sendHotelRead(api, desk.token, generateUnknownId());

  expect(response.status()).toBe(HttpStatus.NotFound);
  expect((await readProblem(response)).status).toBe(HttpStatus.NotFound);
});

test('B-09 AC-1: GET of an id that is no UUID is answered 404', async ({ api, desk }) => {
  expect((await sendHotelRead(api, desk.token, 'not-a-hotel')).status()).toBe(HttpStatus.NotFound);
});

test('B-09 AC-1: PUT of an unknown hotel is answered 404 and saves nothing', async ({
  api,
  desk,
}) => {
  const data = buildHotelSave();

  const response = await sendHotelUpdate(
    api,
    { token: desk.token, hotelId: generateUnknownId() },
    data
  );

  expect(response.status()).toBe(HttpStatus.NotFound);
  expect(await countHotelsNamed(api, desk.token, data.name)).toBe(0);
});

for (const row of CORS_ROWS)
  test(`B-09 AC-1: the web client may send ${row.operation}`, async ({ api }) => {
    const preflight = await sendPreflight(api, row.path, row.method);

    expect(preflight.status()).toBeLessThan(PREFLIGHT_OK_BELOW);
    expectWebClientAllowed(preflight, row.method);
  });
