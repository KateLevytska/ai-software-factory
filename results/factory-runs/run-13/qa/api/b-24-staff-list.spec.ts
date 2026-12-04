import type { APIRequestContext } from '@playwright/test';
import {
  AccountRole,
  AccountStatus,
  createTestUser,
  generateStrongPassword,
  signIn,
} from '../support/accounts.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/hotels.ts';
import { buildLetterToken, createHotel, listIds } from '../support/hotels.ts';
import { HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import {
  createActiveStaff,
  buildTokenEmail,
  createInvitedStaff,
  expectStaffPage,
  readStaffBody,
  sendStaffList,
} from '../support/staff.ts';
import type { StaffMember, StaffQuery } from '../support/staff.ts';
import type { HotelDesk } from '../support/hotels.ts';

const STAFF_PAGE_SIZE = PRODUCT_CONFIG.domain.pages.staff;
const STAFF_MAX_SIZE = 50;

/** The three members of a sort test: each sorts differently by e-mail, name, hotel and time of the invitation. */
const SORT_SET = [
  { suffix: 'b', namePrefix: 'Cc', hotelLetter: 'A' },
  { suffix: 'c', namePrefix: 'Aa', hotelLetter: 'C' },
  { suffix: 'a', namePrefix: 'Bb', hotelLetter: 'B' },
];

/** A sorting the list is asked for, and the members (by their index in SORT_SET) in the order it must answer. */
const SORTS = [
  { sort: 'email,asc', order: [2, 0, 1] },
  { sort: 'email,desc', order: [1, 0, 2] },
  { sort: 'name,asc', order: [1, 2, 0] },
  { sort: 'name,desc', order: [0, 2, 1] },
  { sort: 'hotel,asc', order: [0, 2, 1] },
  { sort: 'hotel,desc', order: [1, 2, 0] },
  { sort: 'createdAt,asc', order: [0, 1, 2] },
  { sort: 'createdAt,desc', order: [2, 1, 0] },
];

const OTHER_SORTS = [
  'role,asc',
  'role,desc',
  'status,asc',
  'status,desc',
  'lastSignInAt,asc',
  'lastSignInAt,desc',
];

const BAD_SORTS = ['name', 'name,up', 'age,asc', 'NAME,ASC', 'name,asc,id'];

interface SortSet {
  token: string;
  members: StaffMember[];
}

/** Invites the three receptionists of SORT_SET (each with its hotel, e-mail and name), one after another. */
async function createSortSet(api: APIRequestContext, desk: HotelDesk): Promise<SortSet> {
  const token = buildLetterToken();
  const members: StaffMember[] = [];
  for (const row of SORT_SET) {
    const hotel = await createHotel(api, desk, { name: `QA ${token} ${row.hotelLetter}` });
    const member = await createInvitedStaff(api, desk, {
      email: buildTokenEmail(token, row.suffix),
      role: AccountRole.Receptionist,
      hotelIds: [hotel.id],
    });
    const name = `${row.namePrefix}${token}`;
    await createActiveStaff(api, member.email, { firstName: name, lastName: name });
    members.push(member);
  }
  return { token, members };
}

test('B-24 AC-5: an invited member is listed with e-mail, role, hotel, date added, status and no name or sign-in yet @BKG-STAFF-001', async ({
  api,
  desk,
}) => {
  const hotel = await createHotel(api, desk);
  const member = await createInvitedStaff(api, desk, {
    role: AccountRole.Receptionist,
    hotelIds: [hotel.id],
  });

  const response = await sendStaffList(api, desk.token, { query: member.email });

  expect(response.status()).toBe(HttpStatus.Ok);
  const page = await readStaffBody(response);
  expect(page.total).toBe(1);
  expect(page.items).toEqual([member]);
  expect(page.items[0]?.hotels).toEqual([{ id: hotel.id, name: hotel.name }]);
  expect(Number.isNaN(Date.parse(member.createdAt))).toBe(false);
});

test('B-24 AC-5: an accepted member is listed with the name and the last sign-in', async ({
  api,
  desk,
}) => {
  const member = await createInvitedStaff(api, desk);
  const password = generateStrongPassword();
  await createActiveStaff(api, member.email, { firstName: 'Iryna', lastName: 'Bondar', password });
  await signIn(api, member.email, password);

  const response = await sendStaffList(api, desk.token, { query: member.email });

  expect(response.status()).toBe(HttpStatus.Ok);
  const [listed] = (await readStaffBody(response)).items;
  expect(listed).toMatchObject({ firstName: 'Iryna', lastName: 'Bondar' });
  expect(Date.parse(listed?.lastSignInAt ?? '')).toBeGreaterThanOrEqual(
    Date.parse(member.createdAt)
  );
});

test('B-24 AC-5: the search finds a member by a part of the e-mail and no one else', async ({
  api,
  desk,
}) => {
  const token = buildLetterToken();
  const other = buildLetterToken();
  const found = await createInvitedStaff(api, desk, { email: buildTokenEmail(token, 'x') });
  await createInvitedStaff(api, desk, { email: buildTokenEmail(other, 'x') });

  const response = await sendStaffList(api, desk.token, { query: token.slice(2, 9) });

  expect(response.status()).toBe(HttpStatus.Ok);
  const page = await readStaffBody(response);
  expect(listIds(page.items)).toEqual([found.id]);
  expect(page.total).toBe(1);
});

test('B-24 AC-5: the search finds a member by a part of the name and no one else', async ({
  api,
  desk,
}) => {
  const token = buildLetterToken();
  const other = buildLetterToken();
  const found = await createInvitedStaff(api, desk);
  const rival = await createInvitedStaff(api, desk);
  await createActiveStaff(api, found.email, { firstName: `K${token}`, lastName: 'Koval' });
  await createActiveStaff(api, rival.email, { firstName: `K${other}`, lastName: 'Koval' });

  const response = await sendStaffList(api, desk.token, { query: token.slice(0, 8) });

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(listIds((await readStaffBody(response)).items)).toEqual([found.id]);
});

test('B-24 AC-5: the status filter lists only the members of that status, one or several', async ({
  api,
  desk,
}) => {
  const token = buildLetterToken();
  const invited = await createInvitedStaff(api, desk, { email: buildTokenEmail(token, 'a') });
  const accepted = await createInvitedStaff(api, desk, { email: buildTokenEmail(token, 'b') });
  await createActiveStaff(api, accepted.email);

  const response = await sendStaffList(api, desk.token, { query: token, status: 'INVITED' });
  expect(response.status()).toBe(HttpStatus.Ok);
  const onlyInvited = await readStaffBody(response);
  const onlyActive = await expectStaffPage(api, desk.token, { query: token, status: 'ACTIVE' });
  const both = await expectStaffPage(
    api,
    desk.token,
    new URLSearchParams([
      ['query', token],
      ['status', 'INVITED'],
      ['status', 'ACTIVE'],
    ])
  );

  expect(listIds(onlyInvited.items)).toEqual([invited.id]);
  expect(listIds(onlyActive.items)).toEqual([accepted.id]);
  expect(listIds(both.items).sort()).toEqual([invited.id, accepted.id].sort());
});

test('B-24 AC-5: the list holds the staff and the archive holds the archived accounts apart', async ({
  api,
  desk,
}) => {
  const token = buildLetterToken();
  const invited = await createInvitedStaff(api, desk, { email: buildTokenEmail(token, 'a') });
  const archived = await createTestUser(api, desk.made, {
    role: AccountRole.Receptionist,
    status: AccountStatus.Archived,
    email: buildTokenEmail(token, 'b'),
  });

  const response = await sendStaffList(api, desk.token, { query: token });
  expect(response.status()).toBe(HttpStatus.Ok);
  const staff = await readStaffBody(response);
  const explicit = await expectStaffPage(api, desk.token, { query: token, archived: false });
  const archive = await expectStaffPage(api, desk.token, { query: token, archived: true });

  expect(listIds(staff.items)).toEqual([invited.id]);
  expect(listIds(explicit.items)).toEqual([invited.id]);
  expect(listIds(archive.items)).toEqual([archived.id]);
  expect(archive.items[0]?.status).toBe(AccountStatus.Archived);
});

test('B-24 AC-5: a page holds domain.pages.staff members, the total counts all and the next page the rest', async ({
  api,
  desk,
}) => {
  const token = buildLetterToken();
  const ids: string[] = [];
  for (let index = 0; index <= STAFF_PAGE_SIZE; index += 1)
    ids.push(
      (
        await createTestUser(api, desk.made, {
          role: AccountRole.Receptionist,
          status: AccountStatus.Active,
          email: buildTokenEmail(token, String(index)),
        })
      ).id
    );

  const response = await sendStaffList(api, desk.token, { query: token });
  expect(response.status()).toBe(HttpStatus.Ok);
  const first = await readStaffBody(response);
  const second = await expectStaffPage(api, desk.token, { query: token, page: 1 });

  expect(first).toMatchObject({ total: ids.length, page: 0, size: STAFF_PAGE_SIZE });
  expect(first.items).toHaveLength(STAFF_PAGE_SIZE);
  expect(second).toMatchObject({ total: ids.length, page: 1, size: STAFF_PAGE_SIZE });
  expect(second.items).toHaveLength(1);
  expect([...listIds(first.items), ...listIds(second.items)].sort()).toEqual([...ids].sort());
});

test('B-24 AC-5: size sets the page and the largest size is accepted', async ({ api, desk }) => {
  const token = buildLetterToken();
  for (const suffix of ['a', 'b', 'c'])
    await createInvitedStaff(api, desk, { email: buildTokenEmail(token, suffix) });

  const response = await sendStaffList(api, desk.token, { query: token, size: 2 });
  expect(response.status()).toBe(HttpStatus.Ok);
  const small = await readStaffBody(response);
  const largest = await expectStaffPage(api, desk.token, { query: token, size: STAFF_MAX_SIZE });

  expect(small).toMatchObject({ total: 3, size: 2 });
  expect(small.items).toHaveLength(2);
  expect(largest).toMatchObject({ total: 3, size: STAFF_MAX_SIZE });
  expect(largest.items).toHaveLength(3);
});

const BAD_PARAMETERS: { name: string; query: StaffQuery; field: string }[] = [
  { name: 'size 0', query: { size: 0 }, field: 'size' },
  { name: `size ${STAFF_MAX_SIZE + 1}`, query: { size: STAFF_MAX_SIZE + 1 }, field: 'size' },
  { name: 'page -1', query: { page: -1 }, field: 'page' },
  { name: 'an unknown status', query: { status: 'DELETED' }, field: 'status' },
  { name: 'an archived that is no boolean', query: { archived: 'maybe' }, field: 'archived' },
  ...BAD_SORTS.map(sort => ({ name: `the sort "${sort}"`, query: { sort }, field: 'sort' })),
];

for (const row of BAD_PARAMETERS)
  test(`B-24 AC-5: ${row.name} is answered 422 at ${row.field}`, async ({ api, desk }) => {
    const response = await sendStaffList(api, desk.token, row.query);

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(response))).toContain(row.field);
  });

for (const row of SORTS)
  test(`B-24 AC-5: the sort ${row.sort} orders the members by that column`, async ({
    api,
    desk,
  }) => {
    const { token, members } = await createSortSet(api, desk);

    const response = await sendStaffList(api, desk.token, { query: token, sort: row.sort });

    expect(response.status()).toBe(HttpStatus.Ok);
    expect(listIds((await readStaffBody(response)).items)).toEqual(
      row.order.map(index => members[index]!.id)
    );
  });

test('B-24 AC-5: without a sort the members are ordered by name ascending', async ({
  api,
  desk,
}) => {
  const { token, members } = await createSortSet(api, desk);

  const response = await sendStaffList(api, desk.token, { query: token });

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(listIds((await readStaffBody(response)).items)).toEqual(
    [1, 2, 0].map(index => members[index]!.id)
  );
});

for (const sort of OTHER_SORTS)
  test(`B-24 AC-5: the sort ${sort} of the contract is accepted`, async ({ api, desk }) => {
    const response = await sendStaffList(api, desk.token, { sort });

    expect(response.status()).toBe(HttpStatus.Ok);
    expect(((await response.json()) as { page: number }).page).toBe(0);
  });
