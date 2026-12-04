// B-10 AC-3, AC-4: GET /admin/hotels/{hotelId}/rooms — the rooms by name, then by id, in pages with the total —
// and who may call the operations of the admin's rooms.
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { PRODUCT_CONFIG } from '../../../src/core/product.config.ts';
import { RuleId } from '../../../src/core/rule-id.ts';
import { Role } from '../../../src/core/security.ts';
import type { AdminRoom } from '../../../src/features/admin-rooms/schemas.ts';
import {
  bearer,
  createSignedInUser,
  readProblem,
  readProblemFields,
  testApp,
} from '../../support/app.ts';
import { insertRoom, openTestDb } from '../../support/db.ts';
import { getAdminList, saveNewHotel } from '../../support/hotels.ts';
import { createAdminHeaders, uploadPhoto } from '../../support/photos.ts';
import { buildRoomSave, postRoom, saveNewRoom } from '../../support/rooms.ts';

type App = Awaited<ReturnType<typeof testApp>>;
type Admin = { authorization: string };
interface RoomPage {
  items: AdminRoom[];
  total: number;
  page: number;
  size: number;
}

const DELETED_AT = new Date('2027-03-01T10:00:00Z');

const listRooms = (
  app: App,
  admin: Admin,
  request: { hotelId: string; query?: Record<string, string | number> }
) =>
  getAdminList(app, admin, {
    url: `/admin/hotels/${request.hotelId}/rooms`,
    query: request.query ?? {},
  });

describe('the list of the rooms of a hotel', () => {
  it("B-10 AC-3: rooms come by name, then by id, in pages that carry the total, and only the hotel's own @BKG-RES-003", async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const hotel = await saveNewHotel(app, admin);
    const otherHotel = await saveNewHotel(app, admin);
    const db = openTestDb();
    const prefix = `QA ${randomUUID()}`;
    const charlie = await saveNewRoom(app, admin, {
      hotelId: hotel.id,
      overrides: { name: `${prefix} Charlie` },
    });
    const alpha = await saveNewRoom(app, admin, {
      hotelId: hotel.id,
      overrides: { name: `${prefix} Alpha` },
    });
    const twins = await Promise.all(
      [1, 2].map(() => insertRoom(db, hotel.id, { name: `${prefix} Bravo` }))
    );
    const [twinFirst, twinSecond] = twins.map(twin => twin.id).sort();
    await saveNewRoom(app, admin, {
      hotelId: otherHotel.id,
      overrides: { name: `${prefix} Zulu` },
    });
    await insertRoom(db, hotel.id, { name: `${prefix} Deleted`, deleted_at: DELETED_AT });

    const whole = await listRooms(app, admin, { hotelId: hotel.id });
    const secondPage = await listRooms(app, admin, {
      hotelId: hotel.id,
      query: { page: 1, size: 2 },
    });
    const beyond = await listRooms(app, admin, { hotelId: hotel.id, query: { page: 5, size: 2 } });

    expect(whole.statusCode).toBe(200);
    const all = whole.json<RoomPage>();
    expect(all).toMatchObject({ total: 4, page: 0, size: 100 });
    expect(all.items.map(room => room.id)).toEqual([alpha.id, twinFirst, twinSecond, charlie.id]);
    expect(all.items[0]).toEqual(alpha);
    expect(secondPage.json<RoomPage>()).toMatchObject({ total: 4, page: 1, size: 2 });
    expect(secondPage.json<RoomPage>().items.map(room => room.id)).toEqual([
      twinSecond,
      charlie.id,
    ]);
    expect(beyond.json<RoomPage>()).toMatchObject({ items: [], total: 4, page: 5, size: 2 });
  });

  it('B-10 AC-3: every room of a page carries its own photos in their order and its price in the product currency @BKG-RES-001', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const hotel = await saveNewHotel(app, admin);
    const [first, second, third] = await Promise.all([
      uploadPhoto(app, admin),
      uploadPhoto(app, admin),
      uploadPhoto(app, admin),
    ]);
    const withTwo = await saveNewRoom(app, admin, {
      hotelId: hotel.id,
      overrides: { name: 'QA Room A', photoIds: [second.id, first.id], pricePerNight: 80.25 },
    });
    await saveNewRoom(app, admin, {
      hotelId: hotel.id,
      overrides: { name: 'QA Room B', photoIds: [third.id] },
    });
    await saveNewRoom(app, admin, { hotelId: hotel.id, overrides: { name: 'QA Room C' } });

    const page = (await listRooms(app, admin, { hotelId: hotel.id })).json<RoomPage>();

    const readPhotoIds = (room: AdminRoom) => room.photos.map(photo => photo.id);
    expect(page.items.map(readPhotoIds)).toEqual([[second.id, first.id], [third.id], []]);
    expect(page.items[0]?.pricePerNight).toEqual({
      amount: 80.25,
      currency: PRODUCT_CONFIG.identity.currency,
    });
    expect(page.items[0]).toEqual(withTwo);
  });

  it('B-10 AC-3: a hotel without rooms lists none, and an unknown, a malformed or a deleted hotel is 404', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const hotel = await saveNewHotel(app, admin);
    const deleted = await saveNewHotel(app, admin);
    await openTestDb()
      .updateTable('hotels')
      .set({ deleted_at: DELETED_AT })
      .where('id', '=', deleted.id)
      .execute();

    const empty = await listRooms(app, admin, { hotelId: hotel.id });
    const answers = await Promise.all(
      [randomUUID(), 'not-an-id', deleted.id].map(hotelId => listRooms(app, admin, { hotelId }))
    );

    expect(empty.json<RoomPage>()).toMatchObject({ items: [], total: 0 });
    expect(answers.map(answer => answer.statusCode)).toEqual([404, 404, 404]);
  });

  it.each([
    ['a size of 0', { size: 0 }, ['size']],
    ['a size above 100', { size: 101 }, ['size']],
    ['a negative page', { page: -1 }, ['page']],
    ['a page beyond what an offset holds', { page: 2_147_483_648 }, ['page']],
    ['a parameter the contract does not have', { query: 'x' }, ['query']],
  ])('B-10 AC-3: %s is 422 naming the field', async (_case, query, fields) => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const hotel = await saveNewHotel(app, admin);

    const response = await listRooms(app, admin, { hotelId: hotel.id, query });

    expect(response.statusCode).toBe(422);
    expect(readProblemFields(response)).toEqual(fields);
  });

  it('B-10 AC-3: a page of the largest size is answered', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const hotel = await saveNewHotel(app, admin);

    const response = await listRooms(app, admin, { hotelId: hotel.id, query: { size: 100 } });

    expect(response.json<RoomPage>()).toMatchObject({ items: [], total: 0, size: 100 });
  });
});

describe('who may use the rooms of the admin', () => {
  it('B-10 AC-4: without a session every operation is 401, as a customer or a receptionist 403 @BKG-AUTH-001', async () => {
    const app = await testApp();
    const id = randomUUID();
    const calls = [
      { method: 'GET', url: `/admin/hotels/${id}/rooms` },
      { method: 'POST', url: `/admin/hotels/${id}/rooms`, payload: buildRoomSave() },
      { method: 'GET', url: `/admin/rooms/${id}` },
      { method: 'PUT', url: `/admin/rooms/${id}`, payload: buildRoomSave() },
    ] as const;
    const customer = await createSignedInUser(app, Role.Customer);
    const receptionist = await createSignedInUser(app, Role.Receptionist);

    for (const call of calls) {
      const asNobody = await app.inject(call);
      const asCustomer = await app.inject({ ...call, headers: bearer(customer.session) });
      const asReceptionist = await app.inject({ ...call, headers: bearer(receptionist.session) });
      const label = `${call.method} ${call.url}`;
      expect([
        label,
        asNobody.statusCode,
        asCustomer.statusCode,
        asReceptionist.statusCode,
      ]).toEqual([label, 401, 403, 403]);
      expect(readProblem(asCustomer).rule).toBe(RuleId.BkgAuth001);
    }
  });

  it('B-10 AC-4: a customer or a receptionist saves nothing @BKG-AUTH-001', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const hotel = await saveNewHotel(app, admin);
    const customer = await createSignedInUser(app, Role.Customer);
    const receptionist = await createSignedInUser(app, Role.Receptionist);

    for (const session of [customer.session, receptionist.session]) {
      const response = await postRoom(app, bearer(session), {
        hotelId: hotel.id,
        body: buildRoomSave(),
      });
      expect(response.statusCode).toBe(403);
    }

    const stored = await openTestDb()
      .selectFrom('rooms')
      .select('id')
      .where('hotel_id', '=', hotel.id)
      .execute();
    expect(stored).toEqual([]);
  });
});
