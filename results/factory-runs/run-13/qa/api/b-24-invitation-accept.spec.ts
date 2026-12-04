import { mergeTests } from '@playwright/test';
import {
  AccountRole,
  AccountStatus,
  createTestUser,
  generateEmail,
  generateStrongPassword,
  joinEmail,
  sendSignIn,
  signIn,
} from '../support/accounts.ts';
import type { Session } from '../support/accounts.ts';
import { test as base, expect } from '../support/fixtures.ts';
import { test as hotels } from '../support/fixtures/hotels.ts';
import { test as lockout } from '../support/fixtures/lockout.ts';
import { createHotel } from '../support/hotels.ts';
import { hasStatus, HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import { buildUnissuedCode } from '../support/password-reset.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { readProfile } from '../support/profile.ts';
import {
  buildTextOfLength,
  buildOtherCode,
  buildPasswordOfLength,
  WEAK_PASSWORDS,
} from '../support/registration.ts';
import {
  createActiveStaff,
  buildInvitationAcceptance,
  createInvitedStaff,
  readInvitationCode,
  expectStaffPage,
  readStaffBody,
  sendInvitationAcceptance,
  sendStaffList,
} from '../support/staff.ts';

const test = mergeTests(base, hotels, lockout);

const ACCEPTED_PASSWORD_MIN = PRODUCT_CONFIG.accounts.password.minLength;
const ACCEPTED_PASSWORD_MAX = PRODUCT_CONFIG.accounts.password.maxLength;
const NAME_MIN = PRODUCT_CONFIG.accounts.personName.minLength;
const NAME_MAX = PRODUCT_CONFIG.accounts.personName.maxLength;

const ACCEPTED_NAME_FIELDS = ['firstName', 'lastName'] as const;
const BAD_NAMES = [
  { name: 'is one character short', build: () => buildTextOfLength(NAME_MIN - 1) },
  { name: 'is one character long', build: () => buildTextOfLength(NAME_MAX + 1) },
  { name: 'has a digit', build: () => 'Olena7' },
];

const MALFORMED_INVITATION_CODES = [
  { name: 'is shorter by one digit', build: () => buildUnissuedCode().slice(1) },
  { name: 'is longer by one digit', build: () => `${buildUnissuedCode()}0` },
  { name: 'has letters', build: () => 'abcdef' },
];

const NOT_INVITED = [AccountStatus.Active, AccountStatus.Blocked, AccountStatus.Archived];

test('B-24 AC-3: the right code, a name and a password answer 200 with a session of the invited role @BKG-STAFF-001', async ({
  api,
  desk,
}) => {
  const member = await createInvitedStaff(api, desk, { role: AccountRole.Admin });

  const response = await sendInvitationAcceptance(
    api,
    await buildInvitationAcceptance(api, member.email, { firstName: 'Olena', lastName: 'Koval' })
  );

  expect(response.status()).toBe(HttpStatus.Ok);
  const session = (await response.json()) as Session;
  expect(session.user).toMatchObject({
    id: member.id,
    email: member.email,
    role: AccountRole.Admin,
    firstName: 'Olena',
    lastName: 'Koval',
  });
  expect((await readProfile(api, session.accessToken)).role).toBe(AccountRole.Admin);
});

test('B-24 AC-3: an invited receptionist is signed in as a RECEPTIONIST @BKG-STAFF-001', async ({
  api,
  desk,
}) => {
  const hotel = await createHotel(api, desk);
  const member = await createInvitedStaff(api, desk, {
    role: AccountRole.Receptionist,
    hotelIds: [hotel.id],
  });

  const response = await sendInvitationAcceptance(
    api,
    await buildInvitationAcceptance(api, member.email)
  );

  expect(response.status()).toBe(HttpStatus.Ok);
  const session = (await response.json()) as Session;
  expect(session.user).toMatchObject({ id: member.id, role: AccountRole.Receptionist });
});

test('B-24 AC-3: the accepted account is ACTIVE with its name and signs in with the new password @BKG-STAFF-001', async ({
  api,
  desk,
}) => {
  const member = await createInvitedStaff(api, desk);
  const password = generateStrongPassword();

  const accepted = await sendInvitationAcceptance(
    api,
    await buildInvitationAcceptance(api, member.email, {
      firstName: 'Iryna',
      lastName: 'Bondar',
      password,
    })
  );
  expect(accepted.status()).toBe(HttpStatus.Ok);

  const response = await sendStaffList(api, desk.token, { query: member.email });

  expect(response.status()).toBe(HttpStatus.Ok);
  const [listed] = (await readStaffBody(response)).items;
  expect(listed).toMatchObject({
    id: member.id,
    status: AccountStatus.Active,
    firstName: 'Iryna',
    lastName: 'Bondar',
  });
  const session = await signIn(api, member.email, password);
  expect(session.user.id).toBe(member.id);
});

test('B-24 AC-3: a wrong code is answered 422 at code, the account stays INVITED and the right code still works', async ({
  api,
  desk,
}) => {
  const member = await createInvitedStaff(api, desk);
  const code = await readInvitationCode(api, member.email);

  const wrong = await sendInvitationAcceptance(
    api,
    await buildInvitationAcceptance(api, member.email, { code: buildOtherCode(code) })
  );

  expect(wrong.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(wrong))).toEqual(['code']);
  const [listed] = (await expectStaffPage(api, desk.token, { query: member.email })).items;
  expect(listed?.status).toBe(AccountStatus.Invited);
  const right = await sendInvitationAcceptance(
    api,
    await buildInvitationAcceptance(api, member.email, { code })
  );
  expect(right.status()).toBe(HttpStatus.Ok);
  expect(((await right.json()) as Session).user.id).toBe(member.id);
});

for (const row of MALFORMED_INVITATION_CODES)
  test(`B-24 AC-3: a code that ${row.name} is answered 422 at code`, async ({ api, desk }) => {
    const member = await createInvitedStaff(api, desk);

    const response = await sendInvitationAcceptance(
      api,
      await buildInvitationAcceptance(api, member.email, { code: row.build() })
    );

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(response))).toEqual(['code']);
  });

test('B-24 AC-3: a used code is answered 422 at code', async ({ api, desk }) => {
  const member = await createInvitedStaff(api, desk);
  const code = await readInvitationCode(api, member.email);
  await createActiveStaff(api, member.email);

  const response = await sendInvitationAcceptance(api, {
    email: member.email,
    code,
    firstName: 'Olena',
    lastName: 'Koval',
    password: generateStrongPassword(),
  });

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toEqual(['code']);
});

test('B-24 AC-3: the code of another invited account is answered 422 at code', async ({
  api,
  desk,
}) => {
  const member = await createInvitedStaff(api, desk);
  const other = await createInvitedStaff(api, desk);
  const own = await readInvitationCode(api, member.email);
  const foreign = await readInvitationCode(api, other.email);

  const response = await sendInvitationAcceptance(
    api,
    await buildInvitationAcceptance(api, member.email, {
      code: foreign === own ? buildOtherCode(own) : foreign,
    })
  );

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toEqual(['code']);
});

test('B-24 AC-3: an e-mail nobody invited is answered 422 at code', async ({ api }) => {
  const response = await sendInvitationAcceptance(api, {
    email: generateEmail(),
    code: buildUnissuedCode(),
    firstName: 'Olena',
    lastName: 'Koval',
    password: generateStrongPassword(),
  });

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toEqual(['code']);
});

for (const status of NOT_INVITED)
  test(`B-24 AC-3: a ${status} account is answered 422 at code and the new password does not sign in`, async ({
    api,
    made,
  }) => {
    const user = await createTestUser(api, made, { role: AccountRole.Receptionist, status });
    const password = generateStrongPassword();

    const response = await sendInvitationAcceptance(api, {
      email: user.email,
      code: buildUnissuedCode(),
      firstName: 'Olena',
      lastName: 'Koval',
      password,
    });

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(response))).toEqual(['code']);
    expect((await sendSignIn(api, user.email, password)).status()).toBe(HttpStatus.Unauthorized);
  });

test('B-24 AC-3: of two concurrent acceptances with one code exactly one is accepted and the other is answered 422 at code @BKG-STAFF-001', async ({
  api,
  desk,
}) => {
  test.setTimeout(30_000);
  const member = await createInvitedStaff(api, desk);
  const first = await buildInvitationAcceptance(api, member.email);
  const second = { ...first, password: generateStrongPassword() };

  const responses = await Promise.all([
    sendInvitationAcceptance(api, first),
    sendInvitationAcceptance(api, second),
  ]);

  expect(responses.map(response => response.status()).sort()).toEqual([
    HttpStatus.Ok,
    HttpStatus.Unprocessable,
  ]);
  const refused = responses.find(response => hasStatus(response, HttpStatus.Unprocessable));
  expect(listProblemFields(await readProblem(refused!))).toEqual(['code']);
});

for (const row of WEAK_PASSWORDS)
  test(`B-24 AC-3: a password that ${row.name} is answered 422 at password and the account stays INVITED @BKG-AUTH-003`, async ({
    api,
    desk,
  }) => {
    const member = await createInvitedStaff(api, desk);
    const password = row.build();

    const response = await sendInvitationAcceptance(
      api,
      await buildInvitationAcceptance(api, member.email, { password })
    );

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(response))).toEqual(['password']);
    const [listed] = (await expectStaffPage(api, desk.token, { query: member.email })).items;
    expect(listed?.status).toBe(AccountStatus.Invited);
  });

for (const length of [ACCEPTED_PASSWORD_MIN, ACCEPTED_PASSWORD_MAX])
  test(`B-24 AC-3: a password of exactly ${length} characters is accepted and signs in @BKG-AUTH-003`, async ({
    api,
    desk,
  }) => {
    const member = await createInvitedStaff(api, desk);
    const password = buildPasswordOfLength(length);
    expect(password).toHaveLength(length);
    const accepted = await sendInvitationAcceptance(
      api,
      await buildInvitationAcceptance(api, member.email, { password })
    );
    expect(accepted.status()).toBe(HttpStatus.Ok);

    const response = await sendSignIn(api, member.email, password);

    expect(response.status()).toBe(HttpStatus.Ok);
  });

for (const field of ACCEPTED_NAME_FIELDS)
  for (const row of BAD_NAMES)
    test(`B-24 AC-3: a ${field} that ${row.name} is answered 422 at ${field}`, async ({
      api,
      desk,
    }) => {
      const member = await createInvitedStaff(api, desk);

      const response = await sendInvitationAcceptance(
        api,
        await buildInvitationAcceptance(api, member.email, { [field]: row.build() })
      );

      expect(response.status()).toBe(HttpStatus.Unprocessable);
      expect(listProblemFields(await readProblem(response))).toEqual([field]);
    });

for (const length of [NAME_MIN, NAME_MAX])
  test(`B-24 AC-3: first and last names of exactly ${length} characters are accepted`, async ({
    api,
    desk,
  }) => {
    const member = await createInvitedStaff(api, desk);
    const name = buildTextOfLength(length);
    expect(name).toHaveLength(length);

    const response = await sendInvitationAcceptance(
      api,
      await buildInvitationAcceptance(api, member.email, { firstName: name, lastName: name })
    );

    expect(response.status()).toBe(HttpStatus.Ok);
    expect(((await response.json()) as Session).user).toMatchObject({
      firstName: name,
      lastName: name,
    });
  });

test('B-24 AC-3: a malformed e-mail on the acceptance is answered 422 at email @BKG-AUTH-002', async ({
  api,
}) => {
  const response = await sendInvitationAcceptance(api, {
    email: joinEmail('guest', 'hotel'),
    code: buildUnissuedCode(),
    firstName: 'Olena',
    lastName: 'Koval',
    password: generateStrongPassword(),
  });

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toEqual(['email']);
});
