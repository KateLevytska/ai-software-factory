import { type Body, type Listed, listIds, readBody } from '../support/body.ts';
import { createRoom } from '../support/catalog.ts';
import { buildStay } from '../support/dates.ts';
import { createBooking } from '../support/bookings.ts';
import { expect, test } from '../support/fixtures.ts';

test('B-03 AC-1: a hotel with a room is listed with its price from @BKG-RES-002', async ({
  api,
  admin,
  hotel,
}) => {
  await createRoom(api, { admin, hotelId: hotel.id, pricePerNight: '2400.00' });
  await createRoom(api, { admin, hotelId: hotel.id, pricePerNight: '1800.00' });
  const response = await api.get('hotels', { params: { city: hotel.city } });
  expect(response.status()).toBe(200);
  const list = await readBody<Listed>(response);
  expect(listIds(list)).toEqual([hotel.id]);
  expect(list.items[0]?.['priceFrom']).toBe('1800.00');
});

test('B-03 AC-1: a hotel without rooms is not listed @BKG-RES-002', async ({ api, hotel }) => {
  const response = await api.get('hotels', { params: { city: hotel.city } });
  expect(response.status()).toBe(200);
  expect((await readBody<Listed>(response)).total).toBe(0);
});

test('B-03 AC-2: a hotel whose only room is taken for the stay is not listed @BKG-INV-001', async ({
  api,
  customer,
  hotel,
  room,
}) => {
  const stay = buildStay({ fromToday: 40, nights: 2 });
  await createBooking(api, customer, { roomId: room.id, stay });
  const response = await api.get('hotels', { params: { city: hotel.city, ...stay, guests: 1 } });
  expect(response.status()).toBe(200);
  expect((await readBody<Listed>(response)).total).toBe(0);
});

test('B-03 AC-2: a party larger than every room lists nothing @BKG-INV-002', async ({
  api,
  hotel,
  room,
}) => {
  const stay = buildStay({ fromToday: 40, nights: 2 });
  const response = await api.get('hotels', {
    params: { city: hotel.city, ...stay, guests: room.capacity + 1 },
  });
  expect(response.status()).toBe(200);
  expect((await readBody<Listed>(response)).total).toBe(0);
});

test('B-03 AC-3: a price range above the room leaves the hotel out @BKG-RES-002', async ({
  api,
  hotel,
  room,
}) => {
  const response = await api.get('hotels', {
    params: { city: hotel.city, priceMin: String(Number(room.pricePerNight) + 1) },
  });
  expect(response.status()).toBe(200);
  expect((await readBody<Listed>(response)).total).toBe(0);
});

test('B-03 AC-3: an amenity the hotel lacks leaves it out @BKG-RES-002', async ({
  api,
  hotel,
  room,
}) => {
  expect(room.id).toBeTruthy();
  const response = await api.get('hotels', { params: { city: hotel.city, amenities: 'pool' } });
  expect(response.status()).toBe(200);
  expect((await readBody<Listed>(response)).total).toBe(0);
});

test('B-03 AC-7: the destinations name the hotel’s city once it has a room', async ({
  api,
  hotel,
  room,
}) => {
  expect(room.id).toBeTruthy();
  const response = await api.get('destinations');
  expect(response.status()).toBe(200);
  const destinations = await readBody<{ cities: string[]; hotels: Body[] }>(response);
  expect(destinations.cities).toContain(hotel.city);
  expect(destinations.hotels).toContainEqual(
    expect.objectContaining({ id: hotel.id, city: hotel.city })
  );
});
