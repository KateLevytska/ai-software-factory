// B-09 AC-1, AC-2, AC-3, AC-5, AC-7: POST /admin/hotels, GET and PUT /admin/hotels/{hotelId} — a hotel saved
// with its photos and receptionists in one transaction, and what the server refuses.
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { describe, expect, it } from 'vitest';
import { PRODUCT_CONFIG } from '../../../src/core/product.config.ts';
import { RuleId } from '../../../src/core/rule-id.ts';
import { Role } from '../../../src/core/security.ts';
import type { AdminHotel } from '../../../src/features/admin-hotels/schemas.ts';
import {
  bearer,
  createSignedInUser,
  createUser,
  readProblem,
  readProblemFields,
  testApp,
} from '../../support/app.ts';
import { insertHotel, insertPhoto, insertRoom, insertUser, openTestDb } from '../../support/db.ts';
import {
  buildHotelSave,
  getHotel,
  PLACE_LINK,
  PLACE_POINT,
  postHotel,
  putHotel,
  registerMapLink,
  saveNewHotel,
} from '../../support/hotels.ts';
import { createAdminHeaders, uploadPhoto } from '../../support/photos.ts';

type Admin = { authorization: string };

const SHORT_LINK = 'https://maps.app.goo.gl/lviv';
/** One more than a request's list may hold (a bound of the schema, BE-ERR-02). */
const TOO_MANY_ITEMS = 101;

/** Whether a hotel of the name was saved: the admin's list, narrowed to the name. */
async function countHotelsNamed(app: FastifyInstance, admin: Admin, name: string) {
  const response = await app.inject({
    method: 'GET',
    url: '/admin/hotels',
    headers: admin,
    query: { query: name },
  });
  return response.json<{ total: number }>().total;
}

describe('a hotel is saved and read back', () => {
  it('B-09 AC-1: POST saves the fields, the photos in their order and the receptionists in one answer, and GET returns the same values @BKG-RES-003 @BKG-RES-001', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const first = await uploadPhoto(app, admin);
    const second = await uploadPhoto(app, admin);
    const receptionist = await createUser(app, { role: Role.Receptionist });
    const body = buildHotelSave({
      name: '  QA Hotel Trimmed  ',
      checkInTime: '9:30',
      amenities: ['pool', 'wifi'],
      photoIds: [second.id, first.id],
      receptionistIds: [receptionist.id],
    });

    const created = await postHotel(app, admin, body);

    expect(created.statusCode).toBe(201);
    const hotel = created.json<AdminHotel>();
    expect(hotel).toMatchObject({
      name: 'QA Hotel Trimmed',
      city: 'Lviv',
      country: 'Ukraine',
      stars: 4,
      description: body['description'],
      amenities: ['pool', 'wifi'],
      timeZone: 'Europe/Kiev',
      checkInTime: '09:30',
      mapLink: PLACE_LINK,
      location: PLACE_POINT,
    });
    expect(hotel.photos).toEqual([second, first]);
    expect(hotel.receptionists).toEqual([
      expect.objectContaining({
        id: receptionist.id,
        email: receptionist.email,
        hotelIds: [hotel.id],
      }),
    ]);
    const read = await getHotel(app, admin, hotel.id);
    expect(read.statusCode).toBe(200);
    expect(read.json()).toEqual(hotel);
  });

  it('B-09 AC-1: PUT saves the changed fields, the new order of the photos and the other receptionist @BKG-RES-003', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const first = await uploadPhoto(app, admin);
    const second = await uploadPhoto(app, admin);
    const before = await createUser(app, { role: Role.Receptionist });
    const after = await createUser(app, { role: Role.Receptionist });
    const hotel = await saveNewHotel(app, admin, {
      photoIds: [first.id, second.id],
      receptionistIds: [before.id],
    });
    const changes = buildHotelSave({
      name: `QA Hotel Changed ${randomUUID()}`,
      city: 'Kyiv',
      stars: 5,
      description: '',
      amenities: [],
      timeZone: 'Europe/Warsaw',
      checkInTime: '15:30',
      photoIds: [second.id, first.id],
      receptionistIds: [after.id],
    });

    const saved = await putHotel(app, admin, { hotelId: hotel.id, body: changes });

    expect(saved.statusCode).toBe(200);
    const changed = saved.json<AdminHotel>();
    expect(changed).toMatchObject({
      id: hotel.id,
      name: changes['name'],
      city: 'Kyiv',
      stars: 5,
      description: '',
      amenities: [],
      timeZone: 'Europe/Warsaw',
      checkInTime: '15:30',
    });
    expect(changed.photos.map(photo => photo.id)).toEqual([second.id, first.id]);
    expect(changed.receptionists.map(person => person.id)).toEqual([after.id]);
    expect((await getHotel(app, admin, hotel.id)).json()).toEqual(changed);
  });

  it('B-09 AC-1: an unknown, a malformed or a deleted id is 404 for GET and PUT', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const db = openTestDb();
    const deleted = await insertHotel(db, { deleted_at: new Date('2027-01-01T00:00:00Z') });

    for (const hotelId of [randomUUID(), 'not-an-id', deleted.id]) {
      const read = await getHotel(app, admin, hotelId);
      const saved = await putHotel(app, admin, { hotelId, body: buildHotelSave() });
      expect([read.statusCode, saved.statusCode]).toEqual([404, 404]);
      expect(readProblem(read).title).toBe('NotFound');
    }
  });

  it('B-09 AC-1: a save that is refused changes nothing of the hotel, its photos or its receptionists', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const photo = await uploadPhoto(app, admin);
    const receptionist = await createUser(app, { role: Role.Receptionist });
    const hotel = await saveNewHotel(app, admin, {
      photoIds: [photo.id],
      receptionistIds: [receptionist.id],
    });
    const other = await createUser(app, { role: Role.Receptionist });

    const refused = await putHotel(app, admin, {
      hotelId: hotel.id,
      body: buildHotelSave({
        name: 'QA Hotel Never Saved',
        photoIds: [randomUUID()],
        receptionistIds: [other.id],
      }),
    });

    expect(refused.statusCode).toBe(422);
    expect((await getHotel(app, admin, hotel.id)).json()).toEqual(hotel);
    expect(await app.deps.files.get(`photos/${photo.id}/large`)).toBeDefined();
  });

  it('B-09 AC-1: a preflight of PUT is allowed for the web origin', async () => {
    const app = await testApp();
    const { corsOrigin } = app.deps.config;

    const preflight = await app.inject({
      method: 'OPTIONS',
      url: `/admin/hotels/${randomUUID()}`,
      headers: {
        origin: corsOrigin,
        'access-control-request-method': 'PUT',
        'access-control-request-headers': 'authorization,content-type',
      },
    });

    expect(preflight.headers['access-control-allow-origin']).toBe(corsOrigin);
    expect(preflight.headers['access-control-allow-methods']).toContain('PUT');
  });
});

describe('what the server refuses to save', () => {
  const { shortTextMaxLength, longTextMaxLength } = PRODUCT_CONFIG.fields;
  const buildManyIds = () => Array.from({ length: TOO_MANY_ITEMS }, () => randomUUID());

  it.each([
    ['a time zone outside the server list', { timeZone: 'Mars/Base' }, ['timeZone']],
    ['an amenity outside the list', { amenities: ['wifi', 'sauna'] }, ['amenities']],
    ['an amenity twice', { amenities: ['wifi', 'wifi'] }, ['amenities']],
    ['no stars', { stars: 0 }, ['stars']],
    ['six stars', { stars: 6 }, ['stars']],
    ['half a star', { stars: 3.5 }, ['stars']],
    ['a blank name', { name: '   ' }, ['name']],
    ['a name too long', { name: 'x'.repeat(shortTextMaxLength + 1) }, ['name']],
    ['a blank city', { city: ' ' }, ['city']],
    ['a country too long', { country: 'x'.repeat(shortTextMaxLength + 1) }, ['country']],
    ['a description too long', { description: 'x'.repeat(longTextMaxLength + 1) }, ['description']],
    ['an hour that is none', { checkInTime: '25:00' }, ['checkInTime']],
    ['a check-in time that is not a time', { checkInTime: 'noon' }, ['checkInTime']],
    ['a blank link', { mapLink: '  ' }, ['mapLink']],
    ['too many receptionists', { receptionistIds: buildManyIds() }, ['receptionistIds']],
    ['too many photos', { photoIds: buildManyIds() }, ['photoIds']],
    ['a property the contract does not have', { rooms: 3 }, ['rooms']],
    [
      'a zone and a link that are both wrong',
      { timeZone: 'Mars/Base', mapLink: 'x' },
      ['mapLink', 'timeZone'],
    ],
  ])(
    'B-09 AC-2: %s is 422 naming the field and nothing is saved',
    async (_case, change, fields) => {
      const app = await testApp();
      const admin = await createAdminHeaders(app);
      // The hotel is found by its city, unless the case breaks the city: then by its name.
      const city = `QA City ${randomUUID()}`;
      const body = buildHotelSave({ city, ...change });
      const found = 'city' in change ? String(body['name']) : city;

      const response = await postHotel(app, admin, body);

      expect(response.statusCode).toBe(422);
      expect(readProblemFields(response)).toEqual(fields);
      expect(await countHotelsNamed(app, admin, found)).toBe(0);
    }
  );

  it('B-09 AC-2: every field of the form is required, and each missing one is named', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);

    for (const field of Object.keys(buildHotelSave())) {
      const body = Object.fromEntries(
        Object.entries(buildHotelSave()).filter(([name]) => name !== field)
      );
      const response = await postHotel(app, admin, body);
      expect([field, response.statusCode, readProblemFields(response)]).toEqual([
        field,
        422,
        [field],
      ]);
    }
  });

  it('B-09 AC-2: the time zone Europe/Kyiv of the browser list is saved and returned as chosen @BKG-INV-004', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);

    const hotel = await saveNewHotel(app, admin, { timeZone: 'Europe/Kyiv' });

    expect(hotel.timeZone).toBe('Europe/Kyiv');
    expect((await getHotel(app, admin, hotel.id)).json<AdminHotel>().timeZone).toBe('Europe/Kyiv');
  });

  it.each([
    ['an old name of another region (US/Eastern)', 'US/Eastern'],
    ['a name without an area (Japan)', 'Japan'],
    ['a listed alias in lower case (europe/kyiv)', 'europe/kyiv'],
    ['a listed zone in lower case (europe/warsaw)', 'europe/warsaw'],
    ['a city in lower case (Europe/warsaw)', 'Europe/warsaw'],
    ['a zone of one name only (UTC)', 'UTC'],
  ])(
    'B-09 AC-2: %s is no zone of any list: 422 at timeZone and nothing is saved @BKG-INV-004',
    async (_case, timeZone) => {
      const app = await testApp();
      const admin = await createAdminHeaders(app);
      const city = `QA City ${randomUUID()}`;

      const response = await postHotel(app, admin, buildHotelSave({ city, timeZone }));

      expect(response.statusCode).toBe(422);
      expect(readProblemFields(response)).toEqual(['timeZone']);
      expect(await countHotelsNamed(app, admin, city)).toBe(0);
    }
  );

  it('B-09 AC-2: a bad time zone on a change leaves the hotel as it was @BKG-INV-004', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const hotel = await saveNewHotel(app, admin);

    const refused = await putHotel(app, admin, {
      hotelId: hotel.id,
      body: buildHotelSave({ timeZone: 'Mars/Base' }),
    });

    expect(refused.statusCode).toBe(422);
    expect(readProblem(refused).rule).toBe(RuleId.BkgRes003);
    expect((await getHotel(app, admin, hotel.id)).json()).toEqual(hotel);
  });
});

describe('the place on the map', () => {
  it('B-09 AC-3: a link with the point in a parameter is saved with that point', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const mapLink = 'https://www.google.com/maps?q=50.45,30.52';

    const hotel = await saveNewHotel(app, admin, { mapLink });

    expect(hotel.mapLink).toBe(mapLink);
    expect(hotel.location).toEqual({ latitude: 50.45, longitude: 30.52 });
  });

  it('B-09 AC-3: a short link is saved as pasted, with the coordinates of where it leads', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    expect((await registerMapLink(app, SHORT_LINK, PLACE_LINK)).statusCode).toBe(204);

    const hotel = await saveNewHotel(app, admin, { mapLink: SHORT_LINK });

    expect(hotel.mapLink).toBe(SHORT_LINK);
    expect(hotel.location).toEqual(PLACE_POINT);
    expect((await getHotel(app, admin, hotel.id)).json()).toEqual(hotel);
  });

  it('B-09 AC-3: a changed link changes the coordinates with it', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const hotel = await saveNewHotel(app, admin);

    const saved = await putHotel(app, admin, {
      hotelId: hotel.id,
      body: buildHotelSave({
        name: hotel.name,
        mapLink: 'https://www.google.com/maps/@50.45,30.52,12z',
      }),
    });

    expect(saved.json<AdminHotel>().location).toEqual({ latitude: 50.45, longitude: 30.52 });
  });

  it('B-09 AC-3: a link of another host or without a point is 422 at mapLink and nothing is saved', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    await registerMapLink(
      app,
      'https://maps.app.goo.gl/elsewhere',
      'https://example.com/maps/@49.84,24.03,15z'
    );
    await registerMapLink(
      app,
      'https://maps.app.goo.gl/nowhere',
      'https://www.google.com/maps/place/Lviv'
    );
    const links = [
      'https://example.com/maps/@49.84,24.03,15z',
      'https://www.google.com/maps/place/Lviv',
      'https://www.google.com/maps/@95.5,24.03,12z',
      'Lviv, Ukraine',
      'javascript:alert(1)',
      'https://maps.app.goo.gl/unknown',
      'https://maps.app.goo.gl/elsewhere',
      'https://maps.app.goo.gl/nowhere',
    ];

    for (const mapLink of links) {
      const body = buildHotelSave({ mapLink });
      const response = await postHotel(app, admin, body);
      expect([mapLink, response.statusCode, readProblemFields(response)]).toEqual([
        mapLink,
        422,
        ['mapLink'],
      ]);
      expect(await countHotelsNamed(app, admin, String(body['name']))).toBe(0);
    }
  });
});

describe('the photos of a hotel', () => {
  /** A photo another record has: a hotel's, a room's, or a person's own. */
  async function createTakenPhotos(app: FastifyInstance, admin: Admin) {
    const db = openTestDb();
    const otherHotel = await saveNewHotel(app, admin, {
      photoIds: [(await uploadPhoto(app, admin)).id],
    });
    const room = await insertRoom(db, (await insertHotel(db)).id);
    const ofRoom = await insertPhoto(db, { room_id: room.id });
    const profile = await insertPhoto(db);
    await insertUser(db, { photo_id: profile.id });
    return {
      'one of another hotel': otherHotel.photos[0]?.id,
      'one of a room': ofRoom.id,
      "one that is a person's own": profile.id,
      'one that does not exist': randomUUID(),
      'an id that is no id': 'not-an-id',
    };
  }

  it('B-09 AC-5: a photo of another hotel, a room or a person, or an unknown one is 422 at photoIds and nothing is saved', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const own = await uploadPhoto(app, admin);
    const hotel = await saveNewHotel(app, admin, { photoIds: [own.id] });

    for (const [kind, photoId] of Object.entries(await createTakenPhotos(app, admin))) {
      const body = buildHotelSave({ name: hotel.name, photoIds: [own.id, photoId] });
      const response = await putHotel(app, admin, { hotelId: hotel.id, body });
      expect([kind, response.statusCode, readProblemFields(response)]).toEqual([
        kind,
        422,
        ['photoIds'],
      ]);
      expect(readProblem(response).rule).toBe(RuleId.BkgRes003);
    }
    expect((await getHotel(app, admin, hotel.id)).json()).toEqual(hotel);
  });

  it('B-09 AC-5: a photo the save drops is deleted: its paths are 404 and its file is gone', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const kept = await uploadPhoto(app, admin);
    const dropped = await uploadPhoto(app, admin);
    const hotel = await saveNewHotel(app, admin, { photoIds: [kept.id, dropped.id] });

    const saved = await putHotel(app, admin, {
      hotelId: hotel.id,
      body: buildHotelSave({ name: hotel.name, photoIds: [kept.id] }),
    });

    expect(saved.json<AdminHotel>().photos).toEqual([kept]);
    expect((await app.inject({ method: 'GET', url: dropped.large })).statusCode).toBe(404);
    expect((await app.inject({ method: 'GET', url: dropped.small })).statusCode).toBe(404);
    expect(await app.deps.files.get(`photos/${dropped.id}/large`)).toBeUndefined();
    expect((await app.inject({ method: 'GET', url: kept.large })).statusCode).toBe(200);
  });

  it('B-09 AC-5: a hotel saved without photos drops all of its own', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const photo = await uploadPhoto(app, admin);
    const hotel = await saveNewHotel(app, admin, { photoIds: [photo.id] });

    const saved = await putHotel(app, admin, {
      hotelId: hotel.id,
      body: buildHotelSave({ name: hotel.name }),
    });

    expect(saved.json<AdminHotel>().photos).toEqual([]);
    expect((await app.inject({ method: 'GET', url: photo.large })).statusCode).toBe(404);
  });

  it('B-09 AC-5: a photo a hotel has is no longer free: a rendition is not replaced', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const photo = await uploadPhoto(app, admin);
    const hotel = await saveNewHotel(app, admin, { photoIds: [photo.id] });

    const second = await postHotel(app, admin, buildHotelSave({ photoIds: [photo.id] }));

    expect(second.statusCode).toBe(422);
    expect((await getHotel(app, admin, hotel.id)).json<AdminHotel>().photos).toEqual([photo]);
  });

  it('B-09 AC-5: two saves that take the same free photo at once leave it to one hotel @BKG-RES-003', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const photo = await uploadPhoto(app, admin);
    const save = () => postHotel(app, admin, buildHotelSave({ photoIds: [photo.id] }));

    const answers = await Promise.all([save(), save()]);

    expect(answers.map(answer => answer.statusCode).sort()).toEqual([201, 422]);
    const refused = answers.find(answer => answer.statusCode === 422);
    expect(readProblemFields(refused!)).toEqual(['photoIds']);
    expect(await app.deps.files.get(`photos/${photo.id}/large`)).toBeDefined();
  });
});

describe('who may save a hotel', () => {
  it('B-09 AC-7: without a session every admin operation is 401, as a customer or a receptionist 403 @BKG-AUTH-001', async () => {
    const app = await testApp();
    const hotelId = randomUUID();
    const calls = [
      { method: 'GET', url: '/admin/hotels' },
      { method: 'POST', url: '/admin/hotels', payload: buildHotelSave() },
      { method: 'GET', url: `/admin/hotels/${hotelId}` },
      { method: 'PUT', url: `/admin/hotels/${hotelId}`, payload: buildHotelSave() },
      { method: 'GET', url: '/admin/receptionists' },
    ] as const;
    const customer = await createSignedInUser(app, Role.Customer);
    const receptionist = await createSignedInUser(app, Role.Receptionist);

    for (const call of calls) {
      const asNobody = await app.inject(call);
      const asCustomer = await app.inject({ ...call, headers: bearer(customer.session) });
      const asReceptionist = await app.inject({ ...call, headers: bearer(receptionist.session) });
      expect([
        call.method,
        call.url.split('/').slice(0, 3).join('/'),
        asNobody.statusCode,
        asCustomer.statusCode,
        asReceptionist.statusCode,
      ]).toEqual([call.method, call.url.split('/').slice(0, 3).join('/'), 401, 403, 403]);
      expect(readProblem(asCustomer).rule).toBe(RuleId.BkgAuth001);
    }
  });

  it('B-09 AC-7: a customer saves nothing @BKG-AUTH-001', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const customer = await createSignedInUser(app, Role.Customer);
    const body = buildHotelSave();

    const response = await postHotel(app, bearer(customer.session), body);

    expect(response.statusCode).toBe(403);
    expect(await countHotelsNamed(app, admin, String(body['name']))).toBe(0);
  });
});
