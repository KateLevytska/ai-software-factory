import { generateUnknownId } from '../support/accounts.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/hotels.ts';
import {
  buildHotelSave,
  countHotelsNamed,
  createHotel,
  listIds,
  readHotel,
  readSavedHotel,
  sendHotelCreate,
  sendHotelUpdate,
} from '../support/hotels.ts';
import { hasStatus, HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import { buildPhoto, createPhoto, PhotoFormat, PhotoSize, readPhoto } from '../support/photos.ts';

test('B-09 AC-5: a photo of another hotel is answered 422 at photoIds and nothing is saved @BKG-RES-003', async ({
  api,
  desk,
}) => {
  const photo = await createPhoto(api, desk, buildPhoto(PhotoFormat.Png));
  const owner = await createHotel(api, desk, { photoIds: [photo.id] });
  const data = buildHotelSave({ photoIds: [photo.id] });

  const response = await sendHotelCreate(api, desk.token, data);

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toContain('photoIds');
  expect(await countHotelsNamed(api, desk.token, data.name)).toBe(0);
  expect(listIds((await readHotel(api, desk.token, owner.id)).photos)).toEqual([photo.id]);
});

test('B-09 AC-5: a change that names a photo of another hotel is answered 422 and the hotel keeps its photos @BKG-RES-003', async ({
  api,
  desk,
}) => {
  const foreign = await createPhoto(api, desk, buildPhoto(PhotoFormat.Jpeg));
  await createHotel(api, desk, { photoIds: [foreign.id] });
  const own = await createPhoto(api, desk, buildPhoto(PhotoFormat.Png));
  const hotel = await createHotel(api, desk, { photoIds: [own.id] });

  const response = await sendHotelUpdate(
    api,
    { token: desk.token, hotelId: hotel.id },
    buildHotelSave({ name: hotel.name, photoIds: [own.id, foreign.id] })
  );

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toContain('photoIds');
  expect(listIds((await readHotel(api, desk.token, hotel.id)).photos)).toEqual([own.id]);
});

test('B-09 AC-5: an unknown photo is answered 422 at photoIds and nothing is saved @BKG-RES-003', async ({
  api,
  desk,
}) => {
  const data = buildHotelSave({ photoIds: [generateUnknownId()] });

  const response = await sendHotelCreate(api, desk.token, data);

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toContain('photoIds');
  expect(await countHotelsNamed(api, desk.token, data.name)).toBe(0);
});

test('B-09 AC-5: a photo dropped by a save is answered 404 afterwards and the kept one is served', async ({
  api,
  desk,
}) => {
  const kept = await createPhoto(api, desk, buildPhoto(PhotoFormat.Png));
  const dropped = await createPhoto(api, desk, buildPhoto(PhotoFormat.Jpeg));
  const hotel = await createHotel(api, desk, { photoIds: [kept.id, dropped.id] });
  expect((await readPhoto(api, dropped.id, PhotoSize.Large)).status()).toBe(HttpStatus.Ok);

  const response = await sendHotelUpdate(
    api,
    { token: desk.token, hotelId: hotel.id },
    buildHotelSave({ name: hotel.name, photoIds: [kept.id] })
  );

  expect(response.status()).toBe(HttpStatus.Ok);
  expect((await readPhoto(api, dropped.id, PhotoSize.Large)).status()).toBe(HttpStatus.NotFound);
  expect((await readPhoto(api, kept.id, PhotoSize.Large)).status()).toBe(HttpStatus.Ok);
  expect(listIds((await readHotel(api, desk.token, hotel.id)).photos)).toEqual([kept.id]);
});

test('B-09 AC-5: two concurrent saves of one free photo - exactly one is saved @BKG-RES-003', async ({
  api,
  desk,
}) => {
  test.setTimeout(30_000);
  const photo = await createPhoto(api, desk, buildPhoto(PhotoFormat.Webp));
  const bodies = [buildHotelSave(), buildHotelSave()].map(data => ({
    ...data,
    photoIds: [photo.id],
  }));

  const responses = await Promise.all(bodies.map(data => sendHotelCreate(api, desk.token, data)));

  expect(responses.map(response => response.status()).sort()).toEqual([
    HttpStatus.Created,
    HttpStatus.Unprocessable,
  ]);
  const saved = responses.find(response => hasStatus(response, HttpStatus.Created));
  const refused = responses.find(response => hasStatus(response, HttpStatus.Unprocessable));
  expect(listProblemFields(await readProblem(refused!))).toContain('photoIds');
  const hotel = await readSavedHotel(saved!, desk.hotels);
  expect(listIds(hotel.photos)).toEqual([photo.id]);
});
