import { mergeTests } from '@playwright/test';
import type { APIRequestContext, APIResponse } from '@playwright/test';
import {
  AccountRole,
  AccountStatus,
  createTestUser,
  generateEmail,
  generateStrongPassword,
  joinEmail,
  readSession,
  sendRefresh,
  sendSignIn,
  sendSignOut,
  signIn,
} from '../support/accounts.ts';
import type { Made, Session, TestUser } from '../support/accounts.ts';
import { buildInstantAfterSeconds, readNowInstant } from '../support/dates.ts';
import { expect, test as base } from '../support/fixtures.ts';
import { test as clockFixture } from '../support/fixtures/clock.ts';
import type { TestClockControl } from '../support/fixtures/clock.ts';
import { test as lockout } from '../support/fixtures/lockout.ts';
import { hasStatus, HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import {
  buildUnissuedCode,
  createResetCode,
  resetPassword,
  sendPasswordReset,
} from '../support/password-reset.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import {
  buildOtherCode,
  buildPasswordOfLength,
  CODE_VALIDITY_SECONDS,
  WEAK_PASSWORDS,
} from '../support/registration.ts';

// One file, one worker: the clock tests below move the product's clock, and a code another worker's
// test is using would expire under it.
const test = mergeTests(base, lockout, clockFixture);

const PASSWORD_MIN = PRODUCT_CONFIG.accounts.password.minLength;
const PASSWORD_MAX = PRODUCT_CONFIG.accounts.password.maxLength;
const CONCURRENT_RESETS = 3;

const MALFORMED_CODES = [
  { name: 'is one digit short', build: () => buildUnissuedCode().slice(1) },
  { name: 'is one digit long', build: () => `${buildUnissuedCode()}0` },
  { name: 'has letters', build: () => 'abcdef' },
];

const SESSION_SOURCES = [
  {
    name: 'made by test support',
    buildSession: (_api: APIRequestContext, user: TestUser): Promise<Session> =>
      Promise.resolve(readSession(user)),
  },
  {
    name: 'made by signing in',
    buildSession: (api: APIRequestContext, user: TestUser): Promise<Session> =>
      signIn(api, user.email, user.password),
  },
];

const CLOSED_STATUSES = [AccountStatus.Blocked, AccountStatus.Archived];

/** A session of a new customer, then a reset of the password: the session that was and one signed in after the reset. */
async function resetBehindSession(
  api: APIRequestContext,
  made: Made,
  source: (typeof SESSION_SOURCES)[number]
): Promise<{ former: Session; current: Session }> {
  const user = await createTestUser(api, made, { role: AccountRole.Customer });
  const former = await source.buildSession(api, user);
  const newPassword = generateStrongPassword();
  await resetPassword(api, user.email, newPassword);
  return { former, current: await signIn(api, user.email, newPassword) };
}

/**
 * Fixes the product's clock at one instant, asks for a reset code there, moves the clock
 * `afterSeconds` later and sends the right code with a new password.
 */
async function resetAfterSeconds(
  fixtures: { api: APIRequestContext; made: Made; clock: TestClockControl },
  afterSeconds: number
): Promise<APIResponse> {
  const { api, made, clock } = fixtures;
  const user = await createTestUser(api, made, { role: AccountRole.Customer });
  const sentAt = readNowInstant();
  await clock.setNow(sentAt);
  const code = await createResetCode(api, user.email);
  await clock.setNow(buildInstantAfterSeconds(sentAt, afterSeconds));
  return sendPasswordReset(api, { email: user.email, code, password: generateStrongPassword() });
}

test('B-05 AC-2: the right code is answered 204 with no body', async ({ api, made }) => {
  const user = await createTestUser(api, made, { role: AccountRole.Customer });
  const code = await createResetCode(api, user.email);

  const response = await sendPasswordReset(api, {
    email: user.email,
    code,
    password: generateStrongPassword(),
  });

  expect(response.status()).toBe(HttpStatus.NoContent);
  expect(await response.text()).toBe('');
});

test('B-05 AC-2: the new password signs in as the same account', async ({ api, made }) => {
  const user = await createTestUser(api, made, { role: AccountRole.Customer });
  const newPassword = generateStrongPassword();
  await resetPassword(api, user.email, newPassword);

  const response = await sendSignIn(api, user.email, newPassword);

  expect(response.status()).toBe(HttpStatus.Ok);
  const session = (await response.json()) as Session;
  expect(session.user).toMatchObject({
    id: user.id,
    role: AccountRole.Customer,
    email: user.email,
  });
});

test('B-05 AC-2: the former password is answered 401 after the reset', async ({ api, made }) => {
  const user = await createTestUser(api, made, { role: AccountRole.Customer });
  await signIn(api, user.email, user.password);
  await resetPassword(api, user.email, generateStrongPassword());

  const response = await sendSignIn(api, user.email, user.password);

  expect(response.status()).toBe(HttpStatus.Unauthorized);
  expect((await readProblem(response)).status).toBe(HttpStatus.Unauthorized);
});

for (const source of SESSION_SOURCES) {
  test(`B-05 AC-2: the access token of a session ${source.name} is answered 401 after the reset`, async ({
    api,
    made,
  }) => {
    const { former, current } = await resetBehindSession(api, made, source);

    const ended = await sendSignOut(api, former.accessToken);
    const alive = await sendSignOut(api, current.accessToken);

    expect(ended.status()).toBe(HttpStatus.Unauthorized);
    expect((await readProblem(ended)).status).toBe(HttpStatus.Unauthorized);
    expect(alive.status()).toBe(HttpStatus.NoContent);
  });

  test(`B-05 AC-2: the refresh token of a session ${source.name} is answered 401 after the reset`, async ({
    api,
    made,
  }) => {
    const { former, current } = await resetBehindSession(api, made, source);

    const ended = await sendRefresh(api, former.refreshToken);
    const alive = await sendRefresh(api, current.refreshToken);

    expect(ended.status()).toBe(HttpStatus.Unauthorized);
    expect((await readProblem(ended)).status).toBe(HttpStatus.Unauthorized);
    expect(alive.status()).toBe(HttpStatus.Ok);
  });
}

test('B-05 AC-2: of concurrent resets with the right code exactly one is accepted', async ({
  api,
  made,
}) => {
  test.setTimeout(30_000);
  const user = await createTestUser(api, made, { role: AccountRole.Customer });
  const code = await createResetCode(api, user.email);

  const responses = await Promise.all(
    Array.from({ length: CONCURRENT_RESETS }, () =>
      sendPasswordReset(api, { email: user.email, code, password: generateStrongPassword() })
    )
  );

  expect(responses.map(response => response.status()).sort()).toEqual([
    HttpStatus.NoContent,
    ...Array<number>(CONCURRENT_RESETS - 1).fill(HttpStatus.Unprocessable),
  ]);
  for (const refused of responses.filter(response => hasStatus(response, HttpStatus.Unprocessable)))
    expect(listProblemFields(await readProblem(refused))).toEqual(['code']);
});

test('B-05 AC-2: a malformed e-mail on the reset is answered 422 with the field email @BKG-AUTH-002', async ({
  api,
}) => {
  const response = await sendPasswordReset(api, {
    email: joinEmail('guest', 'hotel'),
    code: buildUnissuedCode(),
    password: generateStrongPassword(),
  });

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toEqual(['email']);
});

test('B-05 AC-3: a wrong code is answered 422 with the field code and the right one still works', async ({
  api,
  made,
}) => {
  const user = await createTestUser(api, made, { role: AccountRole.Customer });
  const code = await createResetCode(api, user.email);
  const password = generateStrongPassword();

  const wrong = await sendPasswordReset(api, {
    email: user.email,
    code: buildOtherCode(code),
    password,
  });
  const right = await sendPasswordReset(api, { email: user.email, code, password });

  expect(wrong.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(wrong))).toEqual(['code']);
  expect(right.status()).toBe(HttpStatus.NoContent);
});

test('B-05 AC-3: a wrong code does not change the password', async ({ api, made }) => {
  const user = await createTestUser(api, made, { role: AccountRole.Customer });
  const code = await createResetCode(api, user.email);
  const password = generateStrongPassword();

  const wrong = await sendPasswordReset(api, {
    email: user.email,
    code: buildOtherCode(code),
    password,
  });

  expect(wrong.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(wrong))).toEqual(['code']);
  expect((await sendSignIn(api, user.email, password)).status()).toBe(HttpStatus.Unauthorized);
  expect((await sendSignIn(api, user.email, user.password)).status()).toBe(HttpStatus.Ok);
});

for (const row of MALFORMED_CODES)
  test(`B-05 AC-3: a code that ${row.name} is answered 422 with the field code`, async ({
    api,
    made,
  }) => {
    const user = await createTestUser(api, made, { role: AccountRole.Customer });
    await createResetCode(api, user.email);

    const response = await sendPasswordReset(api, {
      email: user.email,
      code: row.build(),
      password: generateStrongPassword(),
    });

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(response))).toEqual(['code']);
  });

test('B-05 AC-3: a used code is answered 422 with the field code', async ({ api, made }) => {
  const user = await createTestUser(api, made, { role: AccountRole.Customer });
  const code = await resetPassword(api, user.email, generateStrongPassword());

  const response = await sendPasswordReset(api, {
    email: user.email,
    code,
    password: generateStrongPassword(),
  });

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toEqual(['code']);
});

test('B-05 AC-3: a replaced code is answered 422 with the field code and the new one works', async ({
  api,
  made,
}) => {
  const user = await createTestUser(api, made, { role: AccountRole.Customer });
  const first = await createResetCode(api, user.email);
  const second = await createResetCode(api, user.email);
  const password = generateStrongPassword();

  const replaced = await sendPasswordReset(api, { email: user.email, code: first, password });
  const current = await sendPasswordReset(api, { email: user.email, code: second, password });

  expect(second).not.toBe(first);
  expect(replaced.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(replaced))).toEqual(['code']);
  expect(current.status()).toBe(HttpStatus.NoContent);
});

test('B-05 AC-3: the code of another account is answered 422 with the field code', async ({
  api,
  made,
}) => {
  const user = await createTestUser(api, made, { role: AccountRole.Customer });
  const other = await createTestUser(api, made, { role: AccountRole.Customer });
  const ownCode = await createResetCode(api, user.email);
  const otherCode = await createResetCode(api, other.email);
  const code = otherCode === ownCode ? buildOtherCode(ownCode) : otherCode;

  const response = await sendPasswordReset(api, {
    email: user.email,
    code,
    password: generateStrongPassword(),
  });

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toEqual(['code']);
});

test('B-05 AC-3: a code for an e-mail without an account is answered 422 with the field code', async ({
  api,
}) => {
  const response = await sendPasswordReset(api, {
    email: generateEmail(),
    code: buildUnissuedCode(),
    password: generateStrongPassword(),
  });

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toEqual(['code']);
});

test('B-05 AC-3: a code entered exactly 15 minutes after it was sent is accepted', async ({
  api,
  made,
  clock,
}) => {
  const response = await resetAfterSeconds({ api, made, clock }, CODE_VALIDITY_SECONDS);

  expect(response.status()).toBe(HttpStatus.NoContent);
});

test('B-05 AC-3: a code entered 15 minutes and a second after it was sent is answered 422 with the field code', async ({
  api,
  made,
  clock,
}) => {
  const response = await resetAfterSeconds({ api, made, clock }, CODE_VALIDITY_SECONDS + 1);

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toEqual(['code']);
});

for (const row of WEAK_PASSWORDS)
  test(`B-05 AC-3: a password that ${row.name} is answered 422 with the field password and changes nothing @BKG-AUTH-003`, async ({
    api,
    made,
  }) => {
    const user = await createTestUser(api, made, { role: AccountRole.Customer });
    const code = await createResetCode(api, user.email);

    const response = await sendPasswordReset(api, {
      email: user.email,
      code,
      password: row.build(),
    });

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(response))).toEqual(['password']);
    expect((await sendSignIn(api, user.email, user.password)).status()).toBe(HttpStatus.Ok);
  });

for (const length of [PASSWORD_MIN, PASSWORD_MAX])
  test(`B-05 AC-3: a password of exactly ${length} characters is accepted and signs in @BKG-AUTH-003`, async ({
    api,
    made,
  }) => {
    const user = await createTestUser(api, made, { role: AccountRole.Customer });
    const password = buildPasswordOfLength(length);
    expect(password).toHaveLength(length);
    await resetPassword(api, user.email, password);

    const response = await sendSignIn(api, user.email, password);

    expect(response.status()).toBe(HttpStatus.Ok);
  });

for (const status of CLOSED_STATUSES)
  test(`B-05 AC-4: a ${status} account is answered 401 at sign-in with the new password after a reset`, async ({
    api,
    made,
  }) => {
    const user = await createTestUser(api, made, { role: AccountRole.Receptionist, status });
    const newPassword = generateStrongPassword();
    await resetPassword(api, user.email, newPassword);

    const response = await sendSignIn(api, user.email, newPassword);

    expect(response.status()).toBe(HttpStatus.Unauthorized);
    expect((await readProblem(response)).status).toBe(HttpStatus.Unauthorized);
  });
