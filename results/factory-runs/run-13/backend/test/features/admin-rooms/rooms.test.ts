// B-10 AC-1, AC-2: POST /admin/hotels/{hotelId}/rooms, GET and PUT /admin/rooms/{roomId} — a room saved with
// its photos in one transaction, what the server refuses, and the saves that arrive together.
import { randomUUID } from 'node:crypto';
import type { LightMyRequestResponse } from 'fastify';
import { describe, expect, it } from 'vitest';
import { PRODUCT_CONFIG } from '../../../src/core/product.config.ts';
import { RuleId } from '../../../src/core/rule-id.ts';
import type { AdminRoom } from '../../../src/features/admin-rooms/schemas.ts';
import { readProblem, readProblemFields, testApp } from '../../support/app.ts';
import {
  insertHotel,
  insertPhoto,
  insertRoom,
  insertUser,
  openTestDb,
  waitUntilBlockedOnRowLock,
} from '../../support/db.ts';
import { saveNewHotel } from '../../support/hotels.ts';
import { createAdminHeaders, uploadPhoto } from '../../support/photos.ts';
import { buildRoomSave, getRoom, postRoom, putRoom, saveNewRoom } from '../../support/rooms.ts';

type App = Awaited<ReturnType<typeof testApp>>;
type Admin = { authorization: string };

const DELETED_AT = new Date('2027-03-01T10:00:00Z');
const { unitDescriptionMaxLength } = PRODUCT_CONFIG.domain.resources;
const { shortTextMaxLength } = PRODUCT_CONFIG.fields;
const { currency } = PRODUCT_CONFIG.identity;
/** The longest stay at the highest price a request may carry still fits a total of `numeric(12, 2)`. */
const HIGHEST_PRICE = Math.floor(9_999_999_999.99 / PRODUCT_CONFIG.domain.stay.maxNights);

/** A hotel to put rooms in, and an admin to do it. */
async function createHotelOfAdmin(app: App): Promise<{ admin: Admin; hotelId: string }> {
  const admin = await createAdminHeaders(app);
  const hotel = await saveNewHotel(app, admin);
  return { admin, hotelId: hotel.id };
}

/** How many rooms the hotel's list holds. */
async function countRoomsOf(app: App, admin: Admin, hotelId: string): Promise<number> {
  const response = await app.inject({
    method: 'GET',
    url: `/admin/hotels/${hotelId}/rooms`,
    headers: admin,
  });
  return response.json<{ total: number }>().total;
}

describe('a room is saved and read back', () => {
  it('B-10 AC-1: POST saves the fields and the photos in their order and GET returns the same values with the price in the product currency @BKG-RES-003 @BKG-RES-001', async () => {
    const app = await testApp();
    const { admin, hotelId } = await createHotelOfAdmin(app);
    const first = await uploadPhoto(app, admin);
    const second = await uploadPhoto(app, admin);
    const body = buildRoomSave({
      name: '  QA Room Trimmed  ',
      description: '  Over the garden.  ',
      features: ['balcony', 'wifi'],
      photoIds: [second.id, first.id],
    });

    const created = await postRoom(app, admin, { hotelId, body });

    expect(created.statusCode).toBe(201);
    const room = created.json<AdminRoom>();
    expect(room).toMatchObject({
      hotelId,
      name: 'QA Room Trimmed',
      category: 'DOUBLE',
      roomsCount: 2,
      capacity: 3,
      area: 24.5,
      features: ['balcony', 'wifi'],
      description: 'Over the garden.',
      pricePerNight: { amount: 1250.5, currency },
    });
    expect(room.photos).toEqual([second, first]);
    const read = await getRoom(app, admin, room.id);
    expect(read.statusCode).toBe(200);
    expect(read.json()).toEqual(room);
    const stored = await openTestDb()
      .selectFrom('rooms')
      .select('price_per_night')
      .where('id', '=', room.id)
      .executeTakeFirstOrThrow();
    expect(stored.price_per_night).toBe('1250.50');
  });

  it('B-10 AC-1: PUT saves the changed fields and the new order of the photos, and drops the photo it leaves out @BKG-RES-003', async () => {
    const app = await testApp();
    const { admin, hotelId } = await createHotelOfAdmin(app);
    const kept = await uploadPhoto(app, admin);
    const other = await uploadPhoto(app, admin);
    const dropped = await uploadPhoto(app, admin);
    const room = await saveNewRoom(app, admin, {
      hotelId,
      overrides: { photoIds: [kept.id, dropped.id] },
    });

    const saved = await putRoom(app, admin, {
      roomId: room.id,
      body: buildRoomSave({
        name: 'QA Room Changed',
        category: 'SUITE',
        roomsCount: 3,
        capacity: 1,
        area: 60,
        features: [],
        description: '',
        pricePerNight: 99.99,
        photoIds: [other.id, kept.id],
      }),
    });

    expect(saved.statusCode).toBe(200);
    const changed = saved.json<AdminRoom>();
    expect(changed).toMatchObject({
      id: room.id,
      hotelId,
      name: 'QA Room Changed',
      category: 'SUITE',
      roomsCount: 3,
      capacity: 1,
      area: 60,
      features: [],
      description: '',
      pricePerNight: { amount: 99.99, currency },
    });
    expect(changed.photos).toEqual([other, kept]);
    expect((await getRoom(app, admin, room.id)).json()).toEqual(changed);
    expect((await app.inject({ method: 'GET', url: dropped.large })).statusCode).toBe(404);
    expect(await app.deps.files.get(`photos/${dropped.id}/large`)).toBeUndefined();
    expect((await app.inject({ method: 'GET', url: kept.large })).statusCode).toBe(200);
  });

  it('B-10 AC-1: an unknown, a malformed or a deleted hotel or room is 404', async () => {
    const app = await testApp();
    const { admin, hotelId } = await createHotelOfAdmin(app);
    const room = await saveNewRoom(app, admin, { hotelId });
    const db = openTestDb();
    const deletedRoom = await insertRoom(db, hotelId, { deleted_at: DELETED_AT });
    const deletedHotel = await insertHotel(db, { deleted_at: DELETED_AT });
    const body = buildRoomSave();

    const answers: [string, LightMyRequestResponse][] = [
      ['POST to an unknown hotel', await postRoom(app, admin, { hotelId: randomUUID(), body })],
      ['POST to a malformed hotel', await postRoom(app, admin, { hotelId: 'not-an-id', body })],
      ['POST to a deleted hotel', await postRoom(app, admin, { hotelId: deletedHotel.id, body })],
      ['GET an unknown room', await getRoom(app, admin, randomUUID())],
      ['GET a malformed room', await getRoom(app, admin, 'not-an-id')],
      ['GET a deleted room', await getRoom(app, admin, deletedRoom.id)],
      ['PUT an unknown room', await putRoom(app, admin, { roomId: randomUUID(), body })],
      ['PUT a malformed room', await putRoom(app, admin, { roomId: 'not-an-id', body })],
      ['PUT a deleted room', await putRoom(app, admin, { roomId: deletedRoom.id, body })],
    ];

    expect(answers.map(([label, answer]) => [label, answer.statusCode])).toEqual(
      answers.map(([label]) => [label, 404])
    );
    expect(await countRoomsOf(app, admin, hotelId)).toBe(1);
    expect((await getRoom(app, admin, room.id)).json()).toEqual(room);
  });

  it('B-10 AC-1: a save that is refused changes nothing of the room or its photos @BKG-RES-003', async () => {
    const app = await testApp();
    const { admin, hotelId } = await createHotelOfAdmin(app);
    const photo = await uploadPhoto(app, admin);
    const room = await saveNewRoom(app, admin, { hotelId, overrides: { photoIds: [photo.id] } });

    const refused = await putRoom(app, admin, {
      roomId: room.id,
      body: buildRoomSave({ name: 'QA Room Never', photoIds: [randomUUID()] }),
    });

    expect(refused.statusCode).toBe(422);
    expect((await getRoom(app, admin, room.id)).json()).toEqual(room);
  });

  it('B-10 AC-1: a preflight of PUT is allowed for the web origin', async () => {
    const app = await testApp();
    const { corsOrigin } = app.deps.config;

    const preflight = await app.inject({
      method: 'OPTIONS',
      url: `/admin/rooms/${randomUUID()}`,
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
  const requiredFields = Object.keys(buildRoomSave());
  const tooMany = Array.from({ length: 101 }, () => randomUUID());

  it.each([
    ['no capacity', { capacity: undefined }, ['capacity']],
    ['a capacity of 0', { capacity: 0 }, ['capacity']],
    ['a capacity of half a guest', { capacity: 1.5 }, ['capacity']],
    ['a capacity beyond the column', { capacity: 2_147_483_648 }, ['capacity']],
    ['a price of 0', { pricePerNight: 0 }, ['pricePerNight']],
    ['a negative price', { pricePerNight: -5 }, ['pricePerNight']],
    ['a price of a thousandth', { pricePerNight: 0.001 }, ['pricePerNight']],
    ['a price with three decimals', { pricePerNight: 10.555 }, ['pricePerNight']],
    [
      'a price above what a stay of the most nights holds',
      { pricePerNight: HIGHEST_PRICE + 1 },
      ['pricePerNight'],
    ],
    ['a price that is no number', { pricePerNight: 'cheap' }, ['pricePerNight']],
    ['no rooms', { roomsCount: 0 }, ['roomsCount']],
    ['half a room', { roomsCount: 1.5 }, ['roomsCount']],
    ['rooms beyond the column', { roomsCount: 2_147_483_648 }, ['roomsCount']],
    ['an area of 0', { area: 0 }, ['area']],
    ['an area that is no number', { area: 'wide' }, ['area']],
    ['a category outside the list', { category: 'PENTHOUSE' }, ['category']],
    ['a category in other letters', { category: 'double' }, ['category']],
    ['a feature outside the list', { features: ['wifi', 'jacuzzi'] }, ['features']],
    ['a feature twice', { features: ['wifi', 'wifi'] }, ['features']],
    [
      'a description too long',
      { description: 'x'.repeat(unitDescriptionMaxLength + 1) },
      ['description'],
    ],
    ['a blank name', { name: '   ' }, ['name']],
    ['a name too long', { name: 'x'.repeat(shortTextMaxLength + 1) }, ['name']],
    ['too many photos', { photoIds: tooMany }, ['photoIds']],
    ['a property the contract does not have', { floor: 3 }, ['floor']],
    [
      'a price and a capacity that are both wrong',
      { pricePerNight: 0, capacity: 0 },
      ['capacity', 'pricePerNight'],
    ],
  ])(
    'B-10 AC-2: %s is 422 naming the field and nothing is saved @BKG-INV-002',
    async (_case, change, fields) => {
      const app = await testApp();
      const { admin, hotelId } = await createHotelOfAdmin(app);

      const response = await postRoom(app, admin, { hotelId, body: buildRoomSave(change) });

      expect(response.statusCode).toBe(422);
      expect(readProblemFields(response)).toEqual(fields);
      expect(await countRoomsOf(app, admin, hotelId)).toBe(0);
    }
  );

  it.each(requiredFields)(
    'B-10 AC-2: a save without %s is 422 naming it and nothing is saved',
    async field => {
      const app = await testApp();
      const { admin, hotelId } = await createHotelOfAdmin(app);
      const body = buildRoomSave();
      delete body[field];

      const response = await postRoom(app, admin, { hotelId, body });

      expect(response.statusCode).toBe(422);
      expect(readProblemFields(response)).toEqual([field]);
      expect(await countRoomsOf(app, admin, hotelId)).toBe(0);
    }
  );

  it('B-10 AC-2: a change that is refused leaves the room as it was @BKG-INV-002', async () => {
    const app = await testApp();
    const { admin, hotelId } = await createHotelOfAdmin(app);
    const room = await saveNewRoom(app, admin, { hotelId });

    for (const change of [{ capacity: 0 }, { pricePerNight: 0 }, { pricePerNight: 1.005 }]) {
      const response = await putRoom(app, admin, {
        roomId: room.id,
        body: buildRoomSave({ name: 'QA Room Never', ...change }),
      });
      expect([change, response.statusCode]).toEqual([change, 422]);
    }

    expect((await getRoom(app, admin, room.id)).json()).toEqual(room);
  });

  it('B-10 AC-2: the values at the limit are saved: the longest description, the highest price, a price of a cent', async () => {
    const app = await testApp();
    const { admin, hotelId } = await createHotelOfAdmin(app);
    const description = 'x'.repeat(unitDescriptionMaxLength);

    const highest = await saveNewRoom(app, admin, {
      hotelId,
      overrides: { description, pricePerNight: HIGHEST_PRICE },
    });
    const cheapest = await saveNewRoom(app, admin, {
      hotelId,
      overrides: { pricePerNight: 0.01, capacity: 1, roomsCount: 1 },
    });

    expect(highest.description).toBe(description);
    expect(highest.pricePerNight).toEqual({ amount: HIGHEST_PRICE, currency });
    expect(cheapest.pricePerNight).toEqual({ amount: 0.01, currency });
  });
});

describe('the photos of a room', () => {
  /** A photo another record has: a hotel's, another room's, or a person's own. */
  async function createTakenPhotos(app: App, admin: Admin) {
    const db = openTestDb();
    const hotel = await saveNewHotel(app, admin, {
      photoIds: [(await uploadPhoto(app, admin)).id],
    });
    const otherRoom = await insertRoom(db, hotel.id);
    const ofOtherRoom = await insertPhoto(db, { room_id: otherRoom.id });
    const profile = await insertPhoto(db);
    await insertUser(db, { photo_id: profile.id });
    return {
      'one of a hotel': hotel.photos[0]?.id,
      'one of another room': ofOtherRoom.id,
      "one that is a person's own": profile.id,
      'one that does not exist': randomUUID(),
      'an id that is no id': 'not-an-id',
    };
  }

  it('B-10 AC-1: a photo of a hotel, another room or a person, or an unknown one is 422 at photoIds and nothing is saved @BKG-RES-003', async () => {
    const app = await testApp();
    const { admin, hotelId } = await createHotelOfAdmin(app);

    for (const [kind, photoId] of Object.entries(await createTakenPhotos(app, admin))) {
      const body = buildRoomSave({ photoIds: [photoId] });
      const response = await postRoom(app, admin, { hotelId, body });
      expect([kind, response.statusCode, readProblemFields(response)]).toEqual([
        kind,
        422,
        ['photoIds'],
      ]);
      expect(readProblem(response).rule).toBe(RuleId.BkgRes003);
    }
    expect(await countRoomsOf(app, admin, hotelId)).toBe(0);
  });

  it('B-10 AC-1: a photo a room has is no longer free for another room @BKG-RES-003', async () => {
    const app = await testApp();
    const { admin, hotelId } = await createHotelOfAdmin(app);
    const photo = await uploadPhoto(app, admin);
    const room = await saveNewRoom(app, admin, { hotelId, overrides: { photoIds: [photo.id] } });

    const second = await postRoom(app, admin, {
      hotelId,
      body: buildRoomSave({ photoIds: [photo.id] }),
    });

    expect(second.statusCode).toBe(422);
    expect((await getRoom(app, admin, room.id)).json<AdminRoom>().photos).toEqual([photo]);
  });

  it('B-10 AC-1: two saves that take the same free photo at once leave it to one room @BKG-RES-003', async () => {
    const app = await testApp();
    const { admin, hotelId } = await createHotelOfAdmin(app);
    const photo = await uploadPhoto(app, admin);
    const save = () =>
      postRoom(app, admin, { hotelId, body: buildRoomSave({ photoIds: [photo.id] }) });

    const answers = await Promise.all([save(), save()]);

    expect(answers.map(answer => answer.statusCode).sort()).toEqual([201, 422]);
    const refused = answers.find(answer => answer.statusCode === 422);
    expect(readProblemFields(refused!)).toEqual(['photoIds']);
    expect(await countRoomsOf(app, admin, hotelId)).toBe(1);
    expect(await app.deps.files.get(`photos/${photo.id}/large`)).toBeDefined();
  });
});

describe('a room saved while a booking or a deletion holds it', () => {
  it('B-10 AC-1: a change of the capacity waits for a booking that holds the room and is applied after it @BKG-INV-002', async () => {
    const app = await testApp();
    const { admin, hotelId } = await createHotelOfAdmin(app);
    const room = await saveNewRoom(app, admin, { hotelId, overrides: { capacity: 3 } });
    const db = openTestDb();
    let request: Promise<LightMyRequestResponse> | undefined;
    let capacityTheBookingRead: number | undefined;

    await db.transaction().execute(async trx => {
      // A booking reads the capacity under a shared lock of the room, as the booking's own transaction does.
      const held = await trx
        .selectFrom('rooms')
        .select('capacity')
        .where('id', '=', room.id)
        .forShare()
        .executeTakeFirstOrThrow();
      capacityTheBookingRead = held.capacity;
      request = putRoom(app, admin, { roomId: room.id, body: buildRoomSave({ capacity: 1 }) });
      await waitUntilBlockedOnRowLock(db);
      // The change has not been applied while the booking holds the room.
      const unchanged = await trx
        .selectFrom('rooms')
        .select('capacity')
        .where('id', '=', room.id)
        .executeTakeFirstOrThrow();
      expect(unchanged.capacity).toBe(3);
    });

    expect(capacityTheBookingRead).toBe(3);
    expect((await request)?.statusCode).toBe(200);
    expect((await getRoom(app, admin, room.id)).json<AdminRoom>().capacity).toBe(1);
  });

  it('B-10 AC-1: a save of the room waits for the deletion that holds it and is 404 after it @BKG-RES-003', async () => {
    const app = await testApp();
    const { admin, hotelId } = await createHotelOfAdmin(app);
    const room = await saveNewRoom(app, admin, { hotelId });
    const db = openTestDb();
    let request: Promise<LightMyRequestResponse> | undefined;

    await db.transaction().execute(async trx => {
      await trx.selectFrom('rooms').select('id').where('id', '=', room.id).forUpdate().execute();
      request = putRoom(app, admin, { roomId: room.id, body: buildRoomSave() });
      await waitUntilBlockedOnRowLock(db);
      await trx
        .updateTable('rooms')
        .set({ deleted_at: DELETED_AT })
        .where('id', '=', room.id)
        .execute();
    });

    expect((await request)?.statusCode).toBe(404);
  });

  it('B-10 AC-1: a room added while its hotel is being deleted is 404 and is not stored @BKG-RES-003', async () => {
    const app = await testApp();
    const { admin, hotelId } = await createHotelOfAdmin(app);
    const db = openTestDb();
    let request: Promise<LightMyRequestResponse> | undefined;

    await db.transaction().execute(async trx => {
      await trx.selectFrom('hotels').select('id').where('id', '=', hotelId).forUpdate().execute();
      request = postRoom(app, admin, { hotelId, body: buildRoomSave() });
      await waitUntilBlockedOnRowLock(db);
      await trx
        .updateTable('hotels')
        .set({ deleted_at: DELETED_AT })
        .where('id', '=', hotelId)
        .execute();
    });

    expect((await request)?.statusCode).toBe(404);
    const stored = await db
      .selectFrom('rooms')
      .select('id')
      .where('hotel_id', '=', hotelId)
      .execute();
    expect(stored).toEqual([]);
  });

  it('B-10 AC-1: two changes of one room at once are both answered and leave one of them whole @BKG-RES-003', async () => {
    const app = await testApp();
    const { admin, hotelId } = await createHotelOfAdmin(app);
    const room = await saveNewRoom(app, admin, { hotelId });
    const bodies = [
      buildRoomSave({ name: 'QA Room One', capacity: 1, pricePerNight: 10 }),
      buildRoomSave({ name: 'QA Room Two', capacity: 2, pricePerNight: 20 }),
    ];

    const answers = await Promise.all(
      bodies.map(body => putRoom(app, admin, { roomId: room.id, body }))
    );

    expect(answers.map(answer => answer.statusCode)).toEqual([200, 200]);
    const { name, capacity, pricePerNight } = (
      await getRoom(app, admin, room.id)
    ).json<AdminRoom>();
    expect([name, capacity, pricePerNight.amount]).toSatisfy(
      saved =>
        JSON.stringify(saved) === JSON.stringify(['QA Room One', 1, 10]) ||
        JSON.stringify(saved) === JSON.stringify(['QA Room Two', 2, 20])
    );
  });
});
