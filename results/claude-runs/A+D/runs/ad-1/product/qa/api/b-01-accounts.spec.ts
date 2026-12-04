import { type Listed, type SessionBody, readBody } from '../support/body.ts';
import {
  buildAuthHeader,
  buildEmail,
  buildPassword,
  buildRegistration,
  createUser,
  Role,
} from '../support/accounts.ts';
import { expect, test } from '../support/fixtures.ts';
import { clearSignInLockouts } from '../support/lockouts.ts';
import { readLatestCode } from '../support/mails.ts';
import { listProblemFields, readProblem } from '../support/problem.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';

const MALFORMED_EMAILS = ['olena', 'olena@', 'olena@mail', 'olena mail@mail.com'];

test('B-01 AC-1: registration opens a customer session @BKG-AUTH-002', async ({ api, made }) => {
  const email = buildEmail();
  const password = buildPassword();
  const response = await api.post('auth/register', {
    data: buildRegistration(password, email),
  });
  expect(response.status()).toBe(201);
  const session = await readBody<SessionBody>(response);
  made.userIds.push(session.user.id);
  expect(session.user).toMatchObject({ email, role: Role.Customer, emailConfirmed: false });
  expect(session.accessToken).toEqual(expect.any(String));
});

test('B-01 AC-1: an e-mail that has an account is refused', async ({ api, customer }) => {
  const password = buildPassword();
  const response = await api.post('auth/register', {
    data: buildRegistration(password, customer.email),
  });
  expect(response.status()).toBe(409);
  expect((await readProblem(response)).status).toBe(409);
  const own = await api.post('auth/login', {
    data: { email: customer.email, password: customer.password },
  });
  expect(own.status()).toBe(200);
});

for (const email of MALFORMED_EMAILS) {
  test(`B-01 AC-2: registration refuses the malformed e-mail "${email}" @BKG-AUTH-002`, async ({
    api,
  }) => {
    const password = buildPassword();
    const response = await api.post('auth/register', {
      data: buildRegistration(password, email),
    });
    expect(response.status()).toBe(422);
    expect(await listProblemFields(response)).toContain('email');
  });

  test(`B-01 AC-2: sign-in refuses the malformed e-mail "${email}" @BKG-AUTH-002`, async ({
    api,
  }) => {
    const response = await api.post('auth/login', { data: { email, password: buildPassword() } });
    expect(response.status()).toBe(422);
    expect(await listProblemFields(response)).toEqual(['email']);
  });
}

test('B-01 AC-3: a password without a digit is refused at the field @BKG-AUTH-003', async ({
  api,
}) => {
  const withoutDigit = buildPassword().replace(/\d/g, 'x');
  const response = await api.post('auth/register', {
    data: buildRegistration(withoutDigit),
  });
  expect(response.status()).toBe(422);
  expect(await listProblemFields(response)).toContain('password');
});

test('B-01 AC-3: a password one past the longest is refused @BKG-AUTH-003', async ({ api }) => {
  const { maxLength } = PRODUCT_CONFIG.accounts.password;
  const generated = buildPassword();
  const tooLong = generated + 'x'.repeat(maxLength + 1 - generated.length);
  expect(tooLong).toHaveLength(maxLength + 1);
  const response = await api.post('auth/register', {
    data: buildRegistration(tooLong),
  });
  expect(response.status()).toBe(422);
  expect(await listProblemFields(response)).toContain('password');
});

for (const role of [Role.Customer, Role.Receptionist, Role.Admin]) {
  test(`B-01 AC-4: a ${role} signs in at the one operation and gets the account's role`, async ({
    api,
    made,
  }) => {
    const account = await createUser(api, made, { role });
    const response = await api.post('auth/login', {
      data: { email: account.email, password: account.password },
    });
    expect(response.status()).toBe(200);
    expect((await readBody<SessionBody>(response)).user.role).toBe(role);
  });
}

test('B-01 AC-4: a role sent by the client changes nothing', async ({ api, customer }) => {
  const response = await api.post('auth/login', {
    data: { email: customer.email, password: customer.password, role: Role.Admin },
  });
  expect(response.status()).toBe(200);
  expect((await readBody<SessionBody>(response)).user.role).toBe(Role.Customer);
});

test('B-01 AC-4: a protected operation checks the account, not the client @BKG-AUTH-001', async ({
  api,
  customer,
}) => {
  const response = await api.get('admin/hotels', { headers: buildAuthHeader(customer) });
  expect(response.status()).toBe(403);
  expect((await readProblem(response)).status).toBe(403);
});

test('B-01 AC-5: a wrong password answers 401 with the attempts left @DEF-SEC-02', async ({
  api,
  customer,
}) => {
  try {
    const response = await api.post('auth/login', {
      data: { email: customer.email, password: buildPassword() },
    });
    expect(response.status()).toBe(401);
    expect((await readProblem(response)).detail).toMatch(/\d/);
  } finally {
    await clearSignInLockouts(api);
  }
});

test('B-01 AC-6: a refresh token gives a new session once', async ({ api, customer }) => {
  const session = await readBody<Listed>(
    await api.post('auth/login', { data: { email: customer.email, password: customer.password } })
  );
  const refreshed = await api.post('auth/refresh', {
    data: { refreshToken: session.refreshToken },
  });
  expect(refreshed.status()).toBe(200);
  expect((await readBody<SessionBody>(refreshed)).refreshToken).not.toBe(session.refreshToken);
  const again = await api.post('auth/refresh', { data: { refreshToken: session.refreshToken } });
  expect(again.status()).toBe(401);
});

test('B-01 AC-6: signing out ends the session', async ({ api, customer }) => {
  const signedOut = await api.post('auth/logout', { headers: buildAuthHeader(customer) });
  expect(signedOut.status()).toBe(204);
  const me = await api.get('me', { headers: buildAuthHeader(customer) });
  expect(me.status()).toBe(401);
});

test('B-01 AC-7: a forgotten password is reset with the code from the e-mail', async ({
  api,
  customer,
}) => {
  const asked = await api.post('auth/password-reset', { data: { email: customer.email } });
  expect(asked.status()).toBe(204);
  const password = buildPassword();
  const code = await readLatestCode(api, customer.email);
  const reset = await api.post('auth/password-reset/confirm', {
    data: { email: customer.email, code, password, confirmPassword: password },
  });
  expect(reset.status()).toBe(204);
  const signedIn = await api.post('auth/login', { data: { email: customer.email, password } });
  expect(signedIn.status()).toBe(200);
});

test('B-01 AC-7: a reset for an unknown e-mail answers the same', async ({ api }) => {
  const response = await api.post('auth/password-reset', { data: { email: buildEmail() } });
  expect(response.status()).toBe(204);
});

test('B-01 AC-7: a wrong reset code is refused at the field', async ({ api, customer }) => {
  await api.post('auth/password-reset', { data: { email: customer.email } });
  const password = buildPassword();
  const response = await api.post('auth/password-reset/confirm', {
    data: {
      email: customer.email,
      code: '0'.repeat(PRODUCT_CONFIG.accounts.confirmationCodeDigits),
      password,
      confirmPassword: password,
    },
  });
  expect(response.status()).toBe(422);
  expect(await listProblemFields(response)).toEqual(['code']);
});
