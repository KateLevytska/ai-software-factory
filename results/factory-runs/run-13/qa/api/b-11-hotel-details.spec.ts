import { generateUnknownId } from '../support/accounts.ts';
import { test } from '../support/fixtures/rooms.ts';
import { expect } from '../support/fixtures.ts';
import { fetchHotelDetails, sendHotelDetails } from '../support/free-rooms.ts';
import { buildMapLink, createOwnedHotel, createRoom, RoomCategory } from '../support/hotels.ts';
import { HttpStatus, readProblem } from '../support/http.ts';

const LATITUDE = 50.45;
const LONGITUDE = 30.52;

test('B-11 AC-1: a visitor without a session reads the hotel details @BKG-RES-001', async ({
  api,
  admin,
  made,
}) => {
  const hotel = await createOwnedHotel(admin, made, {
    city: 'Odesa',
    country: 'Ukraine',
    stars: 4,
    description: 'A hotel of the details test',
    amenities: ['pool', 'spa'],
    timeZone: 'Europe/Kyiv',
  });

  const { response, details } = await fetchHotelDetails(api, hotel.id);
  expect(response.status()).toBe(HttpStatus.Ok);

  expect(details.id).toBe(hotel.id);
  expect(details.name).toBe(hotel.name);
  expect(details.city).toBe('Odesa');
  expect(details.country).toBe('Ukraine');
  expect(details.stars).toBe(4);
  expect(details.description).toBe('A hotel of the details test');
  expect([...details.amenities].sort()).toEqual(['pool', 'spa']);
  expect(details.timeZone).toBe('Europe/Kyiv');
  expect(details.checkInTime).toBe(hotel.checkInTime);
});

test('B-11 AC-1: the photos come in the order the admin saved them @BKG-RES-001', async ({
  api,
  admin,
  made,
  createFreePhotoId,
}) => {
  const first = await createFreePhotoId();
  const second = await createFreePhotoId();
  const third = await createFreePhotoId();
  const order = [second, third, first];
  const hotel = await createOwnedHotel(admin, made, { photoIds: order });

  const { response, details } = await fetchHotelDetails(api, hotel.id);
  expect(response.status()).toBe(HttpStatus.Ok);

  expect(details.photos.map(photo => photo.id)).toEqual(order);
});

test('B-11 AC-1: a hotel without photos has an empty list of photos @BKG-RES-001', async ({
  api,
  hotel,
}) => {
  const { response, details } = await fetchHotelDetails(api, hotel.id);
  expect(response.status()).toBe(HttpStatus.Ok);

  expect(details.photos).toEqual([]);
});

test('B-11 AC-1: the map link comes with the coordinates read from it @BKG-RES-001', async ({
  api,
  admin,
  made,
}) => {
  const link = buildMapLink(LATITUDE, LONGITUDE);
  const hotel = await createOwnedHotel(admin, made, { mapLink: link });

  const { response, details } = await fetchHotelDetails(api, hotel.id);
  expect(response.status()).toBe(HttpStatus.Ok);

  expect(details.mapLink).toBe(link);
  expect(details.location).toEqual({ latitude: LATITUDE, longitude: LONGITUDE });
});

test('B-11 AC-1: the categories are those of the hotel own rooms @BKG-RES-001', async ({
  api,
  admin,
  hotel,
}) => {
  await createRoom(admin, hotel.id, { category: RoomCategory.Suite });
  await createRoom(admin, hotel.id, { category: RoomCategory.Suite });
  await createRoom(admin, hotel.id, { category: RoomCategory.Single });

  const { response, details } = await fetchHotelDetails(api, hotel.id);
  expect(response.status()).toBe(HttpStatus.Ok);

  expect([...details.categories].sort()).toEqual([RoomCategory.Single, RoomCategory.Suite]);
});

test('B-11 AC-1: a hotel without rooms has no categories @BKG-RES-001', async ({ api, hotel }) => {
  const { response, details } = await fetchHotelDetails(api, hotel.id);
  expect(response.status()).toBe(HttpStatus.Ok);

  expect(details.categories).toEqual([]);
});

test('B-11 AC-1: a score of null and no review count while the hotel has no reviews @BKG-REV-001', async ({
  api,
  hotel,
}) => {
  const { response, details } = await fetchHotelDetails(api, hotel.id);
  expect(response.status()).toBe(HttpStatus.Ok);

  expect(details.score).toBeNull();
  expect(details.reviewCount).toBeNull();
});

test('B-11 AC-1: an unknown hotel id is 404 @BKG-RES-001', async ({ api }) => {
  const response = await sendHotelDetails(api, generateUnknownId());

  expect(response.status()).toBe(HttpStatus.NotFound);
  expect((await readProblem(response)).status).toBe(HttpStatus.NotFound);
});
