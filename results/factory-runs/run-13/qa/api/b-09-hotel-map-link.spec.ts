import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/hotels.ts';
import {
  buildHotelSave,
  buildMapLink,
  buildShortMapLink,
  buildWebAddress,
  countHotelsNamed,
  readHotel,
  readSavedHotel,
  registerMapLink,
  sendHotelCreate,
  sendMapLinkRegistration,
} from '../support/hotels.ts';
import { HttpStatus, listProblemFields, readProblem } from '../support/http.ts';

const PLACE = { latitude: 48.8584, longitude: 2.2945 };
const GOOGLE_HOST = 'www.google.com';
const OTHER_HOST = 'example.com';
const COORDINATES = `${PLACE.latitude},${PLACE.longitude}`;

const READABLE_LINKS = [
  {
    form: 'the form with the coordinates after @',
    link: buildMapLink(PLACE.latitude, PLACE.longitude),
  },
  {
    form: 'a place link with the coordinates after @',
    link: buildWebAddress(GOOGLE_HOST, `/maps/place/Eiffel+Tower/@${COORDINATES},17z`),
  },
  {
    form: 'the form with q=latitude,longitude',
    link: buildWebAddress(GOOGLE_HOST, `/maps?q=${COORDINATES}`),
  },
];

const UNREADABLE_LINKS = [
  {
    why: 'a link of another host',
    link: buildWebAddress(OTHER_HOST, `/maps/@${COORDINATES},15z`),
  },
  {
    why: 'a Google Maps link without coordinates',
    link: buildWebAddress(GOOGLE_HOST, '/maps/place/Lviv'),
  },
  { why: 'text that is no link', link: 'the hotel by the river' },
];

for (const row of READABLE_LINKS)
  test(`B-09 AC-3: ${row.form} is saved with its coordinates @BKG-RES-003`, async ({
    api,
    desk,
  }) => {
    const response = await sendHotelCreate(api, desk.token, buildHotelSave({ mapLink: row.link }));

    expect(response.status()).toBe(HttpStatus.Created);
    const hotel = await readSavedHotel(response, desk.hotels);
    expect(hotel.mapLink).toBe(row.link);
    expect(hotel.location).toEqual(PLACE);
    expect((await readHotel(api, desk.token, hotel.id)).location).toEqual(PLACE);
  });

test('B-09 AC-3: a short link test support says leads to a place is saved with that place @BKG-RES-003', async ({
  api,
  desk,
}) => {
  const link = await registerMapLink(api, desk, buildMapLink(PLACE.latitude, PLACE.longitude));

  const response = await sendHotelCreate(api, desk.token, buildHotelSave({ mapLink: link }));

  expect(response.status()).toBe(HttpStatus.Created);
  const hotel = await readSavedHotel(response, desk.hotels);
  expect(hotel.mapLink).toBe(link);
  expect(hotel.location).toEqual(PLACE);
});

for (const row of UNREADABLE_LINKS)
  test(`B-09 AC-3: ${row.why} is answered 422 at mapLink and nothing is saved @BKG-RES-003`, async ({
    api,
    desk,
  }) => {
    const data = buildHotelSave({ mapLink: row.link });

    const response = await sendHotelCreate(api, desk.token, data);

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(response))).toContain('mapLink');
    expect(await countHotelsNamed(api, desk.token, data.name)).toBe(0);
  });

test('B-09 AC-3: a short link that leads to another host is answered 422 at mapLink @BKG-RES-003', async ({
  api,
  desk,
}) => {
  const link = await registerMapLink(
    api,
    desk,
    buildWebAddress(OTHER_HOST, `/maps/@${COORDINATES},15z`)
  );

  const response = await sendHotelCreate(api, desk.token, buildHotelSave({ mapLink: link }));

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toContain('mapLink');
});

test('B-09 AC-3: test support answers 204 for a short link and its target', async ({
  api,
  desk,
}) => {
  const link = buildShortMapLink();
  desk.hotels.mapLinks.push(link);

  const response = await sendMapLinkRegistration(api, {
    link,
    target: buildMapLink(PLACE.latitude, PLACE.longitude),
  });

  expect(response.status()).toBe(HttpStatus.NoContent);
});

for (const field of ['link', 'target'])
  test(`B-09 AC-3: test support answers 422 at ${field} when it is no web address`, async ({
    api,
  }) => {
    const data = {
      link: buildShortMapLink(),
      target: buildMapLink(PLACE.latitude, PLACE.longitude),
      [field]: 'not an address',
    };

    const response = await sendMapLinkRegistration(api, data);

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(response))).toContain(field);
  });
