import {
  AccountRole,
  AccountStatus,
  createTestUser,
  readCreatedUser,
  generateEmail,
  generateUnknownId,
  joinEmail,
  readSession,
  readTestEmailDomain,
  sendTestUserRequest,
} from '../support/accounts.ts';
import { expect, test } from '../support/fixtures.ts';
import { HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';

for (const role of Object.values(AccountRole)) {
  test(`B-02 AC-8: test support creates a ${role} with credentials and a session of that role`, async ({
    api,
    made,
  }) => {
    const response = await sendTestUserRequest(api, { role });

    expect(response.status()).toBe(HttpStatus.Created);
    const user = await readCreatedUser(response, made);
    expect(user.email.endsWith(`@${readTestEmailDomain()}`)).toBe(true);
    expect(user.password.length).toBeGreaterThanOrEqual(PRODUCT_CONFIG.accounts.password.minLength);
    expect(readSession(user).user).toMatchObject({ id: user.id, email: user.email, role });
  });
}

const STATUSES_WITHOUT_SESSION = [
  AccountStatus.Invited,
  AccountStatus.Blocked,
  AccountStatus.Archived,
];

for (const status of STATUSES_WITHOUT_SESSION) {
  test(`B-02 AC-8: a ${status} user is created with credentials and no session`, async ({
    api,
    made,
  }) => {
    const response = await sendTestUserRequest(api, { role: AccountRole.Receptionist, status });

    expect(response.status()).toBe(HttpStatus.Created);
    const user = await readCreatedUser(response, made);
    expect(user.email).toContain('@');
    expect(user.password.length).toBeGreaterThan(0);
    expect(user.session).toBeUndefined();
  });
}

test('B-02 AC-8: an ACTIVE user with the e-mail, names and role asked for gets them in its session', async ({
  api,
  made,
}) => {
  const email = generateEmail();

  const response = await sendTestUserRequest(api, {
    role: AccountRole.Admin,
    status: AccountStatus.Active,
    email,
    firstName: 'Olena',
    lastName: 'Koval',
  });

  expect(response.status()).toBe(HttpStatus.Created);
  const user = await readCreatedUser(response, made);
  expect(user.email).toBe(email);
  expect(readSession(user).user).toMatchObject({
    email,
    role: AccountRole.Admin,
    firstName: 'Olena',
    lastName: 'Koval',
  });
});

test('B-02 AC-8: a user whose e-mail is not confirmed is created without a session', async ({
  api,
  made,
}) => {
  const response = await sendTestUserRequest(api, {
    role: AccountRole.Customer,
    emailConfirmed: false,
  });

  expect(response.status()).toBe(HttpStatus.Created);
  expect((await readCreatedUser(response, made)).session).toBeUndefined();
});

test('B-02 AC-8: the password of a created user has the strength of BKG-AUTH-003', async ({
  api,
  made,
}) => {
  const { minLength, maxLength, specialCharacters } = PRODUCT_CONFIG.accounts.password;

  const response = await sendTestUserRequest(api, { role: AccountRole.Customer });

  expect(response.status()).toBe(HttpStatus.Created);
  const { password } = await readCreatedUser(response, made);
  expect(password.length).toBeGreaterThanOrEqual(minLength);
  expect(password.length).toBeLessThanOrEqual(maxLength);
  expect(password).toMatch(/[a-z]/);
  expect(password).toMatch(/[A-Z]/);
  expect(password).toMatch(/\d/);
  expect([...password].some(char => (specialCharacters as readonly string[]).includes(char))).toBe(
    true
  );
});

test('B-02 AC-8: a second user with the same e-mail is answered 409', async ({ api, made }) => {
  const first = await createTestUser(api, made, { role: AccountRole.Customer });

  const response = await sendTestUserRequest(api, {
    role: AccountRole.Customer,
    email: first.email,
  });

  expect(response.status()).toBe(HttpStatus.Conflict);
  expect((await readProblem(response)).status).toBe(HttpStatus.Conflict);
});

test('B-02 AC-8: a hotel that does not exist is answered 422 at the field hotelIds', async ({
  api,
}) => {
  const response = await sendTestUserRequest(api, {
    role: AccountRole.Receptionist,
    hotelIds: [generateUnknownId()],
  });

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toContain('hotelIds');
});

const INVALID_BODIES = [
  { name: 'an unknown role', data: { role: 'OWNER' }, field: 'role' },
  {
    name: 'an unknown status',
    data: { role: AccountRole.Customer, status: 'DELETED' },
    field: 'status',
  },
  {
    name: 'an e-mail outside the format',
    data: { role: AccountRole.Customer, email: joinEmail('guest', 'hotel') },
    field: 'email',
  },
  {
    name: 'an unknown property',
    data: { role: AccountRole.Customer, admin: true },
    field: 'admin',
  },
];

for (const row of INVALID_BODIES) {
  test(`B-02 AC-8: ${row.name} is answered 422 naming ${row.field}`, async ({ api }) => {
    const response = await sendTestUserRequest(api, row.data);

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(response))).toContain(row.field);
  });
}
