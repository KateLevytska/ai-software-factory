// B-09 AC-4, AC-6: the receptionists of a hotel (BKG-STAFF-001) — who may be assigned, how many hotels one serves
// even when two saves arrive together, and the list the form chooses them from.
import { randomUUID } from 'node:crypto';
import type { LightMyRequestResponse } from 'fastify';
import { describe, expect, it } from 'vitest';
import { UserStatus } from '../../../src/core/db-schema.ts';
import { RuleId } from '../../../src/core/rule-id.ts';
import { Role } from '../../../src/core/security.ts';
import { MAX_HOTELS_PER_RECEPTIONIST } from '../../../src/core/staff-limits.ts';
import type { AdminHotel } from '../../../src/features/admin-hotels/schemas.ts';
import { createUser, readProblem, readProblemFields, testApp } from '../../support/app.ts';
import { insertHotel, openTestDb, waitUntilBlockedOnRowLock } from '../../support/db.ts';
import {
  buildHotelSave,
  createAllButLastAssignments,
  getAdminList,
  getHotel,
  postHotel,
  putHotel,
  saveNewHotel,
} from '../../support/hotels.ts';
import { createAdminHeaders } from '../../support/photos.ts';

type App = Awaited<ReturnType<typeof testApp>>;
type Admin = { authorization: string };

const createReceptionist = (app: App, overrides: Record<string, unknown> = {}) =>
  createUser(app, { role: Role.Receptionist, ...overrides });

const countHotelsServedBy = async (userId: string): Promise<number> => {
  const rows = await openTestDb()
    .selectFrom('hotel_receptionists')
    .select('hotel_id')
    .where('user_id', '=', userId)
    .execute();
  return rows.length;
};

describe('who may be a receptionist of a hotel', () => {
  it('B-09 AC-4: a hotel without a receptionist is saved, and one saved with them drops them when the save has none @BKG-STAFF-001', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const receptionist = await createReceptionist(app);
    const hotel = await saveNewHotel(app, admin, { receptionistIds: [receptionist.id] });
    expect(hotel.receptionists.map(person => person.id)).toEqual([receptionist.id]);

    const saved = await putHotel(app, admin, {
      hotelId: hotel.id,
      body: buildHotelSave({ name: hotel.name, receptionistIds: [] }),
    });

    expect(saved.statusCode).toBe(200);
    expect(saved.json<AdminHotel>().receptionists).toEqual([]);
    expect(await countHotelsServedBy(receptionist.id)).toBe(0);
    expect((await saveNewHotel(app, admin)).receptionists).toEqual([]);
  });

  it('B-09 AC-4: a receptionist who is not ACTIVE, or no receptionist, or unknown is 422 at receptionistIds and nothing is saved @BKG-STAFF-001', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const people = {
      'a blocked receptionist': (await createReceptionist(app, { status: UserStatus.Blocked })).id,
      'an invited receptionist': (await createReceptionist(app, { status: UserStatus.Invited })).id,
      'an archived receptionist': (await createReceptionist(app, { status: UserStatus.Archived }))
        .id,
      'a customer': (await createUser(app, { role: Role.Customer })).id,
      'an admin': (await createUser(app, { role: Role.Admin })).id,
      'an unknown id': randomUUID(),
      'an id that is no id': 'not-an-id',
    };

    for (const [kind, id] of Object.entries(people)) {
      const city = `QA City ${randomUUID()}`;
      const response = await postHotel(app, admin, buildHotelSave({ city, receptionistIds: [id] }));
      expect([kind, response.statusCode, readProblemFields(response)]).toEqual([
        kind,
        422,
        ['receptionistIds'],
      ]);
      expect(readProblem(response).rule).toBe(RuleId.BkgStaff001);
      const found = await app.inject({
        method: 'GET',
        url: '/admin/hotels',
        headers: admin,
        query: { query: city },
      });
      expect(found.json<{ total: number }>().total).toBe(0);
    }
  });

  it('B-09 AC-4: a receptionist who serves the most hotels is refused for one more, and may stay at the hotel they serve @BKG-STAFF-001', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const receptionist = await createReceptionist(app);
    await createAllButLastAssignments(receptionist.id);
    const last = await saveNewHotel(app, admin, { receptionistIds: [receptionist.id] });

    const one = await postHotel(app, admin, buildHotelSave({ receptionistIds: [receptionist.id] }));
    const again = await putHotel(app, admin, {
      hotelId: last.id,
      body: buildHotelSave({ name: last.name, receptionistIds: [receptionist.id] }),
    });

    expect(one.statusCode).toBe(422);
    expect(readProblemFields(one)).toEqual(['receptionistIds']);
    expect(readProblem(one).rule).toBe(RuleId.BkgStaff001);
    expect(again.statusCode).toBe(200);
    expect(await countHotelsServedBy(receptionist.id)).toBe(MAX_HOTELS_PER_RECEPTIONIST);
  });

  it('B-09 AC-4: a receptionist dropped from their hotel can be assigned to another @BKG-STAFF-001', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const receptionist = await createReceptionist(app);
    await createAllButLastAssignments(receptionist.id);
    const first = await saveNewHotel(app, admin, { receptionistIds: [receptionist.id] });
    await putHotel(app, admin, {
      hotelId: first.id,
      body: buildHotelSave({ name: first.name, receptionistIds: [] }),
    });

    const second = await postHotel(
      app,
      admin,
      buildHotelSave({ receptionistIds: [receptionist.id] })
    );

    expect(second.statusCode).toBe(201);
    expect(second.json<AdminHotel>().receptionists[0]?.hotelIds).toContain(
      second.json<AdminHotel>().id
    );
  });

  it('B-09 AC-4: a hotel that was deleted counts for nothing, and its assignment goes when the receptionist is assigned to another @BKG-STAFF-001', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const db = openTestDb();
    const receptionist = await createReceptionist(app);
    await createAllButLastAssignments(receptionist.id);
    const old = await saveNewHotel(app, admin, { receptionistIds: [receptionist.id] });
    await db
      .updateTable('hotels')
      .set({ deleted_at: new Date('2027-01-01T00:00:00Z') })
      .where('id', '=', old.id)
      .execute();

    const next = await postHotel(
      app,
      admin,
      buildHotelSave({ receptionistIds: [receptionist.id] })
    );

    expect(next.statusCode).toBe(201);
    const left = await db
      .selectFrom('hotel_receptionists')
      .select('hotel_id')
      .where('hotel_id', '=', old.id)
      .execute();
    expect(left).toEqual([]);
    expect(await countHotelsServedBy(receptionist.id)).toBe(MAX_HOTELS_PER_RECEPTIONIST);
  });

  it('B-09 AC-4: saving a hotel again keeps the assignment of its receptionist to a deleted hotel @BKG-STAFF-001', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const db = openTestDb();
    const receptionist = await createReceptionist(app);
    const hotel = await saveNewHotel(app, admin, { receptionistIds: [receptionist.id] });
    const deleted = await insertHotel(db, { deleted_at: new Date('2027-01-01T00:00:00Z') });
    await db
      .insertInto('hotel_receptionists')
      .values({ hotel_id: deleted.id, user_id: receptionist.id })
      .execute();

    const saved = await putHotel(app, admin, {
      hotelId: hotel.id,
      body: buildHotelSave({ name: hotel.name, stars: 5, receptionistIds: [receptionist.id] }),
    });

    expect(saved.statusCode).toBe(200);
    const kept = await db
      .selectFrom('hotel_receptionists')
      .select('hotel_id')
      .where('user_id', '=', receptionist.id)
      .orderBy('hotel_id')
      .execute();
    expect(kept.map(row => row.hotel_id).sort()).toEqual([hotel.id, deleted.id].sort());
  });

  it('B-09 AC-4: two saves that give a receptionist their last hotel at once leave them one of them @BKG-STAFF-001', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const receptionist = await createReceptionist(app);
    await createAllButLastAssignments(receptionist.id);
    const save = () =>
      postHotel(app, admin, buildHotelSave({ receptionistIds: [receptionist.id] }));

    const answers: LightMyRequestResponse[] = await Promise.all([save(), save()]);

    expect(answers.map(answer => answer.statusCode).sort()).toEqual([201, 422]);
    const refused = answers.find(answer => answer.statusCode === 422);
    expect(readProblemFields(refused as LightMyRequestResponse)).toEqual(['receptionistIds']);
    expect(await countHotelsServedBy(receptionist.id)).toBe(MAX_HOTELS_PER_RECEPTIONIST);
  });

  it("B-09 AC-4: a save waits for the receptionist's row while another transaction holds it, then counts @BKG-STAFF-001", async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const db = openTestDb();
    const receptionist = await createReceptionist(app);
    await createAllButLastAssignments(receptionist.id);
    const body = buildHotelSave({ receptionistIds: [receptionist.id] });
    let request: Promise<LightMyRequestResponse> | undefined;

    await db.transaction().execute(async trx => {
      await trx
        .selectFrom('users')
        .select('id')
        .where('id', '=', receptionist.id)
        .forUpdate()
        .execute();
      request = postHotel(app, admin, body);
      await waitUntilBlockedOnRowLock(db);
      // The other transaction gives the receptionist their last hotel while the save waits.
      const other = await insertHotel(trx);
      await trx
        .insertInto('hotel_receptionists')
        .values({ hotel_id: other.id, user_id: receptionist.id })
        .execute();
    });

    // The save read the count after it had the row: it sees the hotel that was added meanwhile.
    expect((await request)?.statusCode).toBe(422);
  });
});

describe('the receptionists to choose from', () => {
  /** A token that is part of the e-mails of one test only. */
  const createToken = (): string => randomUUID().replaceAll('-', '');
  /** Letters from a uuid: a person's name has no digits. */
  const toLetters = (text: string): string =>
    [...text.replaceAll('-', '')]
      .map(char => String.fromCharCode('a'.charCodeAt(0) + parseInt(char, 16)))
      .join('');

  const listReceptionists = (app: App, admin: Admin, query: Record<string, string | number>) =>
    getAdminList(app, admin, { url: '/admin/receptionists', query });

  it('B-09 AC-6: only the ACTIVE receptionists are listed, by name, then by id, in pages with the total', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const token = createToken();
    const buildEmail = (kind: string) => `${token}-${kind}@qa.example.com`;
    const bravo = await createReceptionist(app, { email: buildEmail('b'), firstName: 'Bravo' });
    const alpha = await createReceptionist(app, { email: buildEmail('a'), firstName: 'Alpha' });
    const alsoAlpha = await createReceptionist(app, {
      email: buildEmail('c'),
      firstName: 'Alpha',
      lastName: 'Zulu',
    });
    await createReceptionist(app, { email: buildEmail('blocked'), status: UserStatus.Blocked });
    await createReceptionist(app, { email: buildEmail('invited'), status: UserStatus.Invited });
    await createUser(app, { role: Role.Customer, email: buildEmail('customer') });
    await createUser(app, { role: Role.Admin, email: buildEmail('admin') });
    const hotel = await saveNewHotel(app, admin, { receptionistIds: [alpha.id] });

    const all = await listReceptionists(app, admin, { query: token });
    const second = await listReceptionists(app, admin, { query: token, size: 2, page: 1 });
    const beyond = await listReceptionists(app, admin, { query: token, size: 2, page: 5 });

    expect(all.statusCode).toBe(200);
    const page = all.json<{
      items: { id: string; email: string; hotelIds: string[] }[];
      total: number;
      page: number;
      size: number;
    }>();
    expect(page.items.map(person => person.id)).toEqual([alpha.id, alsoAlpha.id, bravo.id]);
    expect(page).toMatchObject({ total: 3, page: 0, size: 100 });
    expect(page.items[0]).toMatchObject({ email: alpha.email, hotelIds: [hotel.id] });
    expect(page.items[2]?.hotelIds).toEqual([]);
    expect(second.json()).toMatchObject({ items: [{ id: bravo.id }], total: 3, page: 1, size: 2 });
    expect(beyond.json()).toMatchObject({ items: [], total: 3, page: 5, size: 2 });
  });

  it('B-09 AC-6: the search matches a part of the name or of the e-mail, and not the characters of a pattern', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const first = toLetters(randomUUID());
    const last = toLetters(randomUUID());
    const person = await createReceptionist(app, { firstName: first, lastName: last });

    const byName = await listReceptionists(app, admin, { query: `${first} ${last.slice(0, 6)}` });
    const byEmail = await listReceptionists(app, admin, { query: person.email.toUpperCase() });
    const byPattern = await listReceptionists(app, admin, { query: `${first}%` });

    expect(byName.json<{ items: { id: string }[] }>().items.map(item => item.id)).toEqual([
      person.id,
    ]);
    expect(byEmail.json<{ items: { id: string }[] }>().items.map(item => item.id)).toEqual([
      person.id,
    ]);
    expect(byPattern.json<{ total: number }>().total).toBe(0);
  });

  it('B-09 AC-6: a page of a size or a number the contract does not allow is 422 at its field', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);

    for (const [field, value] of [
      ['size', 0],
      ['size', 101],
      ['page', -1],
      ['page', 1_000_001],
    ] as const) {
      const response = await listReceptionists(app, admin, { [field]: value });
      expect([field, value, response.statusCode, readProblemFields(response)]).toEqual([
        field,
        value,
        422,
        [field],
      ]);
    }
  });

  it('B-09 AC-6: a hotel lists every receptionist assigned to it, by name', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const second = await createReceptionist(app, { firstName: 'Bravo' });
    const first = await createReceptionist(app, { firstName: 'Alpha' });

    const hotel = await saveNewHotel(app, admin, { receptionistIds: [second.id, first.id] });

    expect(hotel.receptionists.map(person => person.firstName)).toEqual(['Alpha', 'Bravo']);
    expect((await getHotel(app, admin, hotel.id)).json<AdminHotel>().receptionists).toEqual(
      hotel.receptionists
    );
  });
});
