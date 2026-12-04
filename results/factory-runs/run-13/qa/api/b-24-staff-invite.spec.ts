import { mergeTests } from '@playwright/test';
import type { APIRequestContext } from '@playwright/test';
import {
  AccountRole,
  AccountStatus,
  createTestUser,
  generateEmail,
  generateStrongPassword,
  generateUnknownId,
  joinEmail,
  sendSignIn,
} from '../support/accounts.ts';
import { test as base, expect } from '../support/fixtures.ts';
import { test as hotels } from '../support/fixtures/hotels.ts';
import { test as lockout } from '../support/fixtures/lockout.ts';
import { createHotel, readHotelsPerReceptionist } from '../support/hotels.ts';
import type { HotelDesk } from '../support/hotels.ts';
import { hasStatus, HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { buildEmailAtLength } from '../support/registration.ts';
import {
  buildStaffInvite,
  createInvitedStaff,
  listInvitationEmails,
  readInvitedMember,
  expectStaffPage,
  sendStaffInvite,
} from '../support/staff.ts';

const test = mergeTests(base, hotels, lockout);

const CODE_PATTERN = new RegExp(`^\\d{${PRODUCT_CONFIG.accounts.confirmationCodeDigits}}$`);
const INVITE_EMAIL_MAX = PRODUCT_CONFIG.accounts.email.maxLength;

test('B-24 AC-1: a receptionist with a hotel is invited as INVITED and named with that hotel @BKG-STAFF-001', async ({
  api,
  desk,
}) => {
  const hotel = await createHotel(api, desk);
  const data = buildStaffInvite({ role: AccountRole.Receptionist, hotelIds: [hotel.id] });

  const response = await sendStaffInvite(api, desk.token, data);

  expect(response.status()).toBe(HttpStatus.Created);
  const member = await readInvitedMember(response, desk.made);
  expect(member).toMatchObject({
    email: data.email,
    role: AccountRole.Receptionist,
    status: AccountStatus.Invited,
    hotels: [{ id: hotel.id, name: hotel.name }],
    firstName: null,
    lastName: null,
    lastSignInAt: null,
  });
});

test('B-24 AC-1: an admin is invited as INVITED with no hotel @BKG-STAFF-001', async ({
  api,
  desk,
}) => {
  const data = buildStaffInvite({ role: AccountRole.Admin });

  const response = await sendStaffInvite(api, desk.token, data);

  expect(response.status()).toBe(HttpStatus.Created);
  const member = await readInvitedMember(response, desk.made);
  expect(member).toMatchObject({
    email: data.email,
    role: AccountRole.Admin,
    status: AccountStatus.Invited,
    hotels: [],
  });
});

test('B-24 AC-1: the invitation sends one code of the configured number of digits to the invited e-mail', async ({
  api,
  desk,
}) => {
  const data = buildStaffInvite();

  const response = await sendStaffInvite(api, desk.token, data);

  expect(response.status()).toBe(HttpStatus.Created);
  await readInvitedMember(response, desk.made);
  const emails = await listInvitationEmails(api, data.email);
  expect(emails).toHaveLength(1);
  expect(emails[0]?.code).toMatch(CODE_PATTERN);
});

test('B-24 AC-1: an invited account that has not accepted is answered 401 at sign-in', async ({
  api,
  desk,
}) => {
  const member = await createInvitedStaff(api, desk);

  const response = await sendSignIn(api, member.email, generateStrongPassword());

  expect(response.status()).toBe(HttpStatus.Unauthorized);
  expect((await readProblem(response)).status).toBe(HttpStatus.Unauthorized);
});

/** Adds `count` hotels as the admin does and returns their ids. */
async function createHotelIds(
  api: APIRequestContext,
  desk: HotelDesk,
  count: number
): Promise<string[]> {
  const created = await Promise.all(Array.from({ length: count }, () => createHotel(api, desk)));
  return created.map(hotel => hotel.id);
}

/** The hotelIds a receptionist is refused with: the number of hotels they may serve is exact (BKG-STAFF-001). */
const REFUSED_HOTEL_IDS = [
  { name: 'without hotelIds', buildHotelIds: () => Promise.resolve(undefined) },
  { name: 'with an empty hotelIds', buildHotelIds: () => Promise.resolve([]) },
  {
    name: 'with a hotel nobody has',
    buildHotelIds: () => Promise.resolve([generateUnknownId()]),
  },
  {
    name: 'with one hotel more than allowed',
    buildHotelIds: (api: APIRequestContext, desk: HotelDesk) =>
      createHotelIds(api, desk, readHotelsPerReceptionist() + 1),
  },
];

for (const row of REFUSED_HOTEL_IDS)
  test(`B-24 AC-2: a receptionist ${row.name} is answered 422 at hotelIds and nothing is created @BKG-STAFF-001`, async ({
    api,
    desk,
  }) => {
    const data = buildStaffInvite({
      role: AccountRole.Receptionist,
      hotelIds: await row.buildHotelIds(api, desk),
    });

    const response = await sendStaffInvite(api, desk.token, data);

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(response))).toEqual(['hotelIds']);
    expect((await expectStaffPage(api, desk.token, { query: data.email })).total).toBe(0);
  });

test('B-24 AC-2: a receptionist with exactly the allowed number of hotels is invited @BKG-STAFF-001', async ({
  api,
  desk,
}) => {
  const allowed = await createHotelIds(api, desk, readHotelsPerReceptionist());
  const data = buildStaffInvite({ role: AccountRole.Receptionist, hotelIds: allowed });

  const response = await sendStaffInvite(api, desk.token, data);

  expect(response.status()).toBe(HttpStatus.Created);
  const member = await readInvitedMember(response, desk.made);
  expect(member.hotels.map(hotel => hotel.id).sort()).toEqual([...allowed].sort());
});

test('B-24 AC-2: an admin with a hotel is answered 422 at hotelIds @BKG-STAFF-001', async ({
  api,
  desk,
}) => {
  const hotel = await createHotel(api, desk);

  const response = await sendStaffInvite(
    api,
    desk.token,
    buildStaffInvite({ role: AccountRole.Admin, hotelIds: [hotel.id] })
  );

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toContain('hotelIds');
});

test('B-24 AC-2: a role outside the staff roles is answered 422 at role', async ({ api, desk }) => {
  const response = await sendStaffInvite(
    api,
    desk.token,
    buildStaffInvite({ role: AccountRole.Customer })
  );

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toContain('role');
});

test('B-24 AC-2: a malformed e-mail is answered 422 at email and nothing is created @BKG-AUTH-002', async ({
  api,
  desk,
}) => {
  const email = joinEmail('guest', 'hotel');

  const response = await sendStaffInvite(api, desk.token, buildStaffInvite({ email }));

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toEqual(['email']);
  expect((await expectStaffPage(api, desk.token, { query: 'guest@hotel' })).items).toEqual([]);
});

test('B-24 AC-2: an e-mail of exactly the maximum length is invited @BKG-AUTH-002', async ({
  api,
  desk,
}) => {
  const email = buildEmailAtLength(INVITE_EMAIL_MAX);
  expect(email).toHaveLength(INVITE_EMAIL_MAX);

  const response = await sendStaffInvite(api, desk.token, buildStaffInvite({ email }));

  expect(response.status()).toBe(HttpStatus.Created);
  expect((await readInvitedMember(response, desk.made)).email).toBe(email);
});

test('B-24 AC-2: an e-mail one character over the maximum is answered 422 at email @BKG-AUTH-002', async ({
  api,
  desk,
}) => {
  const email = buildEmailAtLength(INVITE_EMAIL_MAX + 1);
  expect(email).toHaveLength(INVITE_EMAIL_MAX + 1);

  const response = await sendStaffInvite(api, desk.token, buildStaffInvite({ email }));

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toEqual(['email']);
});

test('B-24 AC-2: an e-mail of an invited account is answered 409 at email @BKG-STAFF-001', async ({
  api,
  desk,
}) => {
  const first = await createInvitedStaff(api, desk);

  const response = await sendStaffInvite(api, desk.token, buildStaffInvite({ email: first.email }));

  expect(response.status()).toBe(HttpStatus.Conflict);
  expect(listProblemFields(await readProblem(response))).toEqual(['email']);
  expect((await listInvitationEmails(api, first.email)).length).toBe(1);
});

test('B-24 AC-2: an e-mail of an active customer is answered 409 at email @BKG-STAFF-001', async ({
  api,
  desk,
}) => {
  const customer = await createTestUser(api, desk.made, { role: AccountRole.Customer });

  const response = await sendStaffInvite(
    api,
    desk.token,
    buildStaffInvite({ email: customer.email })
  );

  expect(response.status()).toBe(HttpStatus.Conflict);
  expect(listProblemFields(await readProblem(response))).toEqual(['email']);
});

test('B-24 AC-2: of two concurrent invitations of one e-mail exactly one is created and the other is answered 409 at email @BKG-STAFF-001', async ({
  api,
  desk,
}) => {
  test.setTimeout(30_000);
  const email = generateEmail();

  const responses = await Promise.all([
    sendStaffInvite(api, desk.token, buildStaffInvite({ email })),
    sendStaffInvite(api, desk.token, buildStaffInvite({ email })),
  ]);

  expect(responses.map(response => response.status()).sort()).toEqual([
    HttpStatus.Created,
    HttpStatus.Conflict,
  ]);
  const refused = responses.find(response => hasStatus(response, HttpStatus.Conflict));
  expect(listProblemFields(await readProblem(refused!))).toEqual(['email']);
  await readInvitedMember(
    responses.find(response => hasStatus(response, HttpStatus.Created))!,
    desk.made
  );
  expect((await expectStaffPage(api, desk.token, { query: email })).total).toBe(1);
  expect(await listInvitationEmails(api, email)).toHaveLength(1);
});
