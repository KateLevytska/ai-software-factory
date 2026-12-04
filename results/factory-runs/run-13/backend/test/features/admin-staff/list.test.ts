// B-24 AC-5, AC-6: GET /admin/staff (UC-21) — the staff or the archive, a page of `domain.pages.staff`,
// searched, filtered by status and sorted. Each test lists only its own members: it searches by a tag
// of its own in their e-mails.
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { UserStatus } from '../../../src/core/db-schema.ts';
import { PRODUCT_CONFIG } from '../../../src/core/product.config.ts';
import { Role } from '../../../src/core/security.ts';
import { StaffSort, type StaffMember } from '../../../src/features/admin-staff/schemas.ts';
import { createUser, readProblemFields, testApp } from '../../support/app.ts';
import { openTestDb } from '../../support/db.ts';
import { saveNewHotel } from '../../support/hotels.ts';
import { createAdminHeaders } from '../../support/photos.ts';
import { getStaff } from '../../support/staff.ts';

type App = Awaited<ReturnType<typeof testApp>>;
interface StaffPage {
  items: StaffMember[];
  total: number;
  page: number;
  size: number;
}

/** A tag for the e-mails of one test: unique, letters and digits only. */
const createTag = (): string => randomUUID().replaceAll('-', '');

const createMember = (app: App, tag: string, overrides: Record<string, unknown> = {}) =>
  createUser(app, {
    role: Role.Receptionist,
    email: `qa-${tag}-${randomUUID().slice(0, 8)}@qa.example.com`,
    ...overrides,
  });

const setLastSignIn = (userId: string, at: string) =>
  openTestDb()
    .updateTable('users')
    .set({ last_sign_in_at: new Date(at) })
    .where('id', '=', userId)
    .execute();

const listOf = async (app: App, query: Record<string, string | number | boolean | string[]>) => {
  const admin = await createAdminHeaders(app);
  const response = await getStaff(app, admin, query);
  expect(response.statusCode).toBe(200);
  return response.json<StaffPage>();
};

describe('GET /admin/staff', () => {
  it('B-24 AC-5: the staff has name, e-mail, role, hotels, date added, status and last sign-in, and a page is domain.pages.staff long', async () => {
    const app = await testApp();
    const tag = createTag();
    const admin = await createAdminHeaders(app);
    const hotel = await saveNewHotel(app, admin);
    const member = await createMember(app, tag, {
      firstName: 'Olena',
      lastName: 'Kovalenko',
      hotelIds: [hotel.id],
    });

    const page = await listOf(app, { query: tag });

    expect(page).toMatchObject({ total: 1, page: 0, size: PRODUCT_CONFIG.domain.pages.staff });
    const [item] = page.items;
    expect(page.items).toEqual([
      {
        id: member.id,
        firstName: 'Olena',
        lastName: 'Kovalenko',
        email: member.email,
        role: Role.Receptionist,
        hotels: [{ id: hotel.id, name: hotel.name }],
        createdAt: item?.createdAt,
        status: UserStatus.Active,
        lastSignInAt: null,
      },
    ]);
    expect(Number.isNaN(Date.parse(item?.createdAt ?? ''))).toBe(false);
  });

  it('B-24 AC-5: customers are never listed, the archive is apart from the staff @BKG-STAFF-001', async () => {
    const app = await testApp();
    const tag = createTag();
    const active = await createMember(app, tag);
    const archived = await createMember(app, tag, { status: UserStatus.Archived });
    await createUser(app, {
      role: Role.Customer,
      email: `qa-${tag}-customer@qa.example.com`,
    });

    const staff = await listOf(app, { query: tag });
    const archive = await listOf(app, { query: tag, archived: true });
    const explicit = await listOf(app, { query: tag, archived: false });

    expect(staff.items.map(member => member.id)).toEqual([active.id]);
    expect(explicit.items.map(member => member.id)).toEqual([active.id]);
    expect(archive.items.map(member => member.id)).toEqual([archived.id]);
    expect(staff.total).toBe(1);
    expect(archive.total).toBe(1);
  });

  it('B-24 AC-5: a part of the name, the e-mail or the hotel finds the member, anything else none', async () => {
    const app = await testApp();
    const tag = createTag();
    const admin = await createAdminHeaders(app);
    const hotel = await saveNewHotel(app, admin, { name: `QA Palace ${tag}` });
    const named = await createMember(app, tag, { firstName: 'Zinovia', lastName: 'Hrytsenko' });
    const placed = await createMember(app, tag, { hotelIds: [hotel.id] });
    const find = async (query: string) =>
      (await listOf(app, { query })).items.map(member => member.id).sort();

    expect(await find(`zinovia hryt`)).toEqual([named.id]);
    expect(await find(`Palace ${tag}`)).toEqual([placed.id]);
    expect(await find(tag)).toEqual([named.id, placed.id].sort());
    expect(await find(`${tag}%`)).toEqual([]);
    expect(await find(`no-such-${tag}`)).toEqual([]);
  });

  it('B-24 AC-5: it is filtered by one or several statuses', async () => {
    const app = await testApp();
    const tag = createTag();
    const invited = await createMember(app, tag, { status: UserStatus.Invited });
    const active = await createMember(app, tag);
    const blocked = await createMember(app, tag, { status: UserStatus.Blocked });
    const listIds = async (status: string[], archived = false) =>
      (await listOf(app, { query: tag, status, archived })).items.map(member => member.id).sort();

    expect(await listIds([UserStatus.Invited])).toEqual([invited.id]);
    expect(await listIds([UserStatus.Invited, UserStatus.Blocked])).toEqual(
      [invited.id, blocked.id].sort()
    );
    expect(await listIds([UserStatus.Active])).toEqual([active.id]);
    expect(await listIds([UserStatus.Archived])).toEqual([]);
  });

  it.each([
    [StaffSort.EmailAsc, (members: StaffMember[]) => members.map(member => member.email)],
    [StaffSort.EmailDesc, (members: StaffMember[]) => members.map(member => member.email)],
    [StaffSort.NameAsc, (members: StaffMember[]) => members.map(member => member.firstName)],
    [StaffSort.NameDesc, (members: StaffMember[]) => members.map(member => member.firstName)],
  ])('B-24 AC-5: sorted by %s', async (sort, read) => {
    const app = await testApp();
    const tag = createTag();
    await createMember(app, tag, { firstName: 'Bohdan' });
    await createMember(app, tag, { firstName: 'Anna' });
    await createMember(app, tag, { firstName: 'Chrystyna' });

    const page = await listOf(app, { query: tag, sort });

    const values = read(page.items).map(value => (value ?? '').toLowerCase());
    const ascending = [...values].sort();
    expect(values).toEqual(sort.endsWith('asc') ? ascending : ascending.reverse());
  });

  it('B-24 AC-5: it is sorted by hotel, role, status, last sign-in and the date added, in the exact order, ties by id', async () => {
    const app = await testApp();
    const tag = createTag();
    const admin = await createAdminHeaders(app);
    const hotelB = await saveNewHotel(app, admin, { name: `QA B ${tag}` });
    const hotelA = await saveNewHotel(app, admin, { name: `QA A ${tag}` });
    const atB = await createMember(app, tag, { hotelIds: [hotelB.id] });
    const atA = await createMember(app, tag, { hotelIds: [hotelA.id], status: UserStatus.Blocked });
    const boss = await createMember(app, tag, { role: Role.Admin, status: UserStatus.Invited });
    await setLastSignIn(atB.id, '2027-01-02T10:00:00Z');
    await setLastSignIn(atA.id, '2027-01-03T10:00:00Z');
    const listIds = async (sort: StaffSort) =>
      (await listOf(app, { query: tag, sort })).items.map(member => member.id);
    // Two receptionists tie on role: the smaller id comes first, whatever the direction.
    const tied = [atB.id, atA.id].sort();

    // No hotel and no sign-in sort as null: after the others ascending, before them descending.
    expect(await listIds(StaffSort.HotelAsc)).toEqual([atA.id, atB.id, boss.id]);
    expect(await listIds(StaffSort.HotelDesc)).toEqual([boss.id, atB.id, atA.id]);
    expect(await listIds(StaffSort.RoleAsc)).toEqual([boss.id, ...tied]);
    expect(await listIds(StaffSort.RoleDesc)).toEqual([...tied, boss.id]);
    expect(await listIds(StaffSort.StatusAsc)).toEqual([atB.id, atA.id, boss.id]);
    expect(await listIds(StaffSort.StatusDesc)).toEqual([boss.id, atA.id, atB.id]);
    expect(await listIds(StaffSort.LastSignInAtAsc)).toEqual([atB.id, atA.id, boss.id]);
    expect(await listIds(StaffSort.LastSignInAtDesc)).toEqual([boss.id, atA.id, atB.id]);
    expect(await listIds(StaffSort.CreatedAtAsc)).toEqual([atB.id, atA.id, boss.id]);
    expect(await listIds(StaffSort.CreatedAtDesc)).toEqual([boss.id, atA.id, atB.id]);
  });

  it('B-24 AC-5: pages follow each other without a member twice, with the total of all', async () => {
    const app = await testApp();
    const tag = createTag();
    for (let count = 0; count < 3; count++) await createMember(app, tag);

    const first = await listOf(app, { query: tag, size: 2, page: 0 });
    const second = await listOf(app, { query: tag, size: 2, page: 1 });
    const beyond = await listOf(app, { query: tag, size: 2, page: 2 });

    expect([first.total, second.total, beyond.total]).toEqual([3, 3, 3]);
    expect([first.items.length, second.items.length, beyond.items.length]).toEqual([2, 1, 0]);
    const seen = [...first.items, ...second.items].map(member => member.id);
    expect(new Set(seen).size).toBe(3);
  });

  it('B-24 AC-5: another sort, a status or a size outside the contract, and an unknown parameter are 422 at their field', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const readRejectedFields = async (query: Record<string, string | number | string[]>) => {
      const response = await getStaff(app, admin, query);
      expect(response.statusCode).toBe(422);
      return readProblemFields(response);
    };

    expect(await readRejectedFields({ sort: 'name,sideways' })).toEqual(['sort']);
    expect(await readRejectedFields({ sort: 'phone,asc' })).toEqual(['sort']);
    expect(await readRejectedFields({ status: ['GONE'] })).toEqual(['status']);
    expect(await readRejectedFields({ size: 0 })).toEqual(['size']);
    expect(await readRejectedFields({ size: 51 })).toEqual(['size']);
    expect(await readRejectedFields({ page: -1 })).toEqual(['page']);
    expect(await readRejectedFields({ page: 2_147_483_648 })).toEqual(['page']);
    expect(await readRejectedFields({ role: Role.Admin })).toHaveLength(1);
  });
});
