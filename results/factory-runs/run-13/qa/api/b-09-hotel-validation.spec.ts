import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/hotels.ts';
import {
  buildHotelPrefix,
  buildHotelSave,
  countHotelsNamed,
  createHotel,
  readSavedHotel,
  readHotel,
  sendHotelCreate,
  sendHotelUpdate,
  type HotelSave,
} from '../support/hotels.ts';
import { HttpStatus, listProblemFields, readProblem } from '../support/http.ts';

const MIN_STARS = 1;
const MAX_STARS = 5;

const INVALID_VALUES: { name: string; field: string; change: Partial<HotelSave> }[] = [
  { name: 'a time zone outside the list', field: 'timeZone', change: { timeZone: 'Mars/Base' } },
  { name: 'an empty time zone', field: 'timeZone', change: { timeZone: '' } },
  { name: 'an amenity outside the list', field: 'amenities', change: { amenities: ['jacuzzi'] } },
  { name: 'stars below the scale', field: 'stars', change: { stars: MIN_STARS - 1 } },
  { name: 'stars above the scale', field: 'stars', change: { stars: MAX_STARS + 1 } },
  { name: 'a blank name', field: 'name', change: { name: '   ' } },
];

const REQUIRED_FIELDS: (keyof HotelSave)[] = [
  'name',
  'city',
  'country',
  'stars',
  'description',
  'amenities',
  'timeZone',
  'checkInTime',
  'mapLink',
  'receptionistIds',
  'photoIds',
];

for (const row of INVALID_VALUES)
  test(`B-09 AC-2: ${row.name} is answered 422 at ${row.field} and nothing is saved @BKG-RES-003`, async ({
    api,
    desk,
  }) => {
    const key = buildHotelPrefix();
    const data = { ...buildHotelSave({ name: key, city: key }), ...row.change };

    const response = await sendHotelCreate(api, desk.token, data);

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(response))).toContain(row.field);
    expect(await countHotelsNamed(api, desk.token, key)).toBe(0);
  });

for (const field of REQUIRED_FIELDS)
  test(`B-09 AC-2: a save without ${field} is answered 422 at ${field} and nothing is saved`, async ({
    api,
    desk,
  }) => {
    const key = buildHotelPrefix();
    const data: Partial<HotelSave> = buildHotelSave({ name: key, city: key });
    delete data[field];

    const response = await sendHotelCreate(api, desk.token, data);

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(response))).toContain(field);
    expect(await countHotelsNamed(api, desk.token, key)).toBe(0);
  });

for (const stars of [MIN_STARS, MAX_STARS])
  test(`B-09 AC-2: ${stars} stars, the edge of the scale, is accepted @BKG-RES-003`, async ({
    api,
    desk,
  }) => {
    const response = await sendHotelCreate(api, desk.token, buildHotelSave({ stars }));

    expect(response.status()).toBe(HttpStatus.Created);
    expect((await readSavedHotel(response, desk.hotels)).stars).toBe(stars);
  });

// Europe/Kyiv is the zone of the BKG-INV-004 scenario.
for (const timeZone of ['Pacific/Auckland', 'Europe/Kyiv'])
  test(`B-09 AC-2: the time zone ${timeZone} of the list is saved and returned as chosen @BKG-INV-004`, async ({
    api,
    desk,
  }) => {
    const response = await sendHotelCreate(api, desk.token, buildHotelSave({ timeZone }));

    expect(response.status()).toBe(HttpStatus.Created);
    const hotel = await readSavedHotel(response, desk.hotels);
    expect(hotel.timeZone).toBe(timeZone);
    expect((await readHotel(api, desk.token, hotel.id)).timeZone).toBe(timeZone);
  });

test('B-09 AC-2: a refused change leaves the hotel as it was @BKG-RES-003', async ({
  api,
  desk,
}) => {
  const hotel = await createHotel(api, desk);
  const data = buildHotelSave({ name: hotel.name, city: 'Elsewhere', timeZone: 'Mars/Base' });

  const response = await sendHotelUpdate(api, { token: desk.token, hotelId: hotel.id }, data);

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toContain('timeZone');
  expect(await readHotel(api, desk.token, hotel.id)).toEqual(hotel);
});
