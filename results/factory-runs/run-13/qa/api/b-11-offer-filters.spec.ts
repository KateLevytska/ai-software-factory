import { test } from '../support/fixtures/rooms.ts';
import { expect } from '../support/fixtures.ts';
import {
  buildOfferStay,
  fetchFreeRooms,
  listOfferIds,
  sendFreeRooms,
} from '../support/free-rooms.ts';
import { createRoom, RoomCategory } from '../support/hotels.ts';
import { HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';

const MORE_BUCKET = PRODUCT_CONFIG.domain.stay.roomsBuckets[2];
const ROOMS_OF_ONE = 1;
const ROOMS_OF_TWO = 2;
const ROOMS_OF_THREE = 3;
const ROOMS_OF_FOUR = 4;

test('B-11 AC-4: the bucket 1 offers only rooms of one room @BKG-RES-001', async ({
  api,
  admin,
  hotel,
}) => {
  const one = await createRoom(admin, hotel.id, { roomsCount: ROOMS_OF_ONE });
  await createRoom(admin, hotel.id, { roomsCount: ROOMS_OF_TWO });
  await createRoom(admin, hotel.id, { roomsCount: ROOMS_OF_THREE });
  const stay = buildOfferStay(hotel.timeZone);

  const { response, offers } = await fetchFreeRooms(api, hotel.id, { ...stay, rooms: '1' });
  expect(response.status()).toBe(HttpStatus.Ok);

  expect(listOfferIds(offers)).toEqual([one.id]);
});

test('B-11 AC-4: the bucket 2 offers only rooms of two rooms @BKG-RES-001', async ({
  api,
  admin,
  hotel,
}) => {
  await createRoom(admin, hotel.id, { roomsCount: ROOMS_OF_ONE });
  const two = await createRoom(admin, hotel.id, { roomsCount: ROOMS_OF_TWO });
  await createRoom(admin, hotel.id, { roomsCount: ROOMS_OF_THREE });
  const stay = buildOfferStay(hotel.timeZone);

  const { response, offers } = await fetchFreeRooms(api, hotel.id, { ...stay, rooms: '2' });
  expect(response.status()).toBe(HttpStatus.Ok);

  expect(listOfferIds(offers)).toEqual([two.id]);
});

test('B-11 AC-4: the last bucket offers rooms of three rooms and more @BKG-RES-001', async ({
  api,
  admin,
  hotel,
}) => {
  await createRoom(admin, hotel.id, { roomsCount: ROOMS_OF_TWO });
  const three = await createRoom(admin, hotel.id, { roomsCount: ROOMS_OF_THREE });
  const four = await createRoom(admin, hotel.id, { roomsCount: ROOMS_OF_FOUR });
  const stay = buildOfferStay(hotel.timeZone);

  const { response, offers } = await fetchFreeRooms(api, hotel.id, { ...stay, rooms: MORE_BUCKET });
  expect(response.status()).toBe(HttpStatus.Ok);

  expect(listOfferIds(offers).sort()).toEqual([three.id, four.id].sort());
});

test('B-11 AC-4: without a bucket rooms of every size are offered @BKG-RES-001', async ({
  api,
  admin,
  hotel,
}) => {
  await createRoom(admin, hotel.id, { roomsCount: ROOMS_OF_ONE });
  await createRoom(admin, hotel.id, { roomsCount: ROOMS_OF_FOUR });
  const stay = buildOfferStay(hotel.timeZone);

  const { response, offers } = await fetchFreeRooms(api, hotel.id, stay);
  expect(response.status()).toBe(HttpStatus.Ok);

  expect(offers.total).toBe(2);
});

test('B-11 AC-4: the category offers only rooms of it @BKG-RES-001', async ({
  api,
  admin,
  hotel,
}) => {
  await createRoom(admin, hotel.id, { category: RoomCategory.Single });
  const suite = await createRoom(admin, hotel.id, { category: RoomCategory.Suite });
  await createRoom(admin, hotel.id, { category: RoomCategory.Double });
  const stay = buildOfferStay(hotel.timeZone);

  const { response, offers } = await fetchFreeRooms(api, hotel.id, {
    ...stay,
    category: RoomCategory.Suite,
  });
  expect(response.status()).toBe(HttpStatus.Ok);

  expect(listOfferIds(offers)).toEqual([suite.id]);
});

test('B-11 AC-4: the bucket and the category together narrow the offers @BKG-RES-001', async ({
  api,
  admin,
  hotel,
}) => {
  await createRoom(admin, hotel.id, { category: RoomCategory.Suite, roomsCount: ROOMS_OF_ONE });
  const both = await createRoom(admin, hotel.id, {
    category: RoomCategory.Suite,
    roomsCount: ROOMS_OF_TWO,
  });
  await createRoom(admin, hotel.id, { category: RoomCategory.Double, roomsCount: ROOMS_OF_TWO });
  const stay = buildOfferStay(hotel.timeZone);

  const { response, offers } = await fetchFreeRooms(api, hotel.id, {
    ...stay,
    rooms: '2',
    category: RoomCategory.Suite,
  });

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(listOfferIds(offers)).toEqual([both.id]);
});

const OUTSIDE_LIST = [
  { field: 'rooms', value: '4', why: 'a bucket outside the list' },
  { field: 'rooms', value: '0', why: 'a bucket of no rooms' },
  { field: 'rooms', value: '3', why: 'the last bucket without its plus' },
  { field: 'category', value: 'PENTHOUSE', why: 'a category outside the list' },
  { field: 'category', value: 'suite', why: 'a category in lower case' },
];

for (const row of OUTSIDE_LIST) {
  test(`B-11 AC-4: ${row.why} is 422 naming ${row.field} @BKG-RES-001`, async ({ api, hotel }) => {
    const stay = buildOfferStay(hotel.timeZone);

    const response = await sendFreeRooms(api, hotel.id, {
      ...stay,
      guests: 1,
      [row.field]: row.value,
    });

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(response))).toContain(row.field);
  });
}
