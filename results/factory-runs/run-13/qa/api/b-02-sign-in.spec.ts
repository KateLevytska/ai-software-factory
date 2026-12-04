import { mergeTests } from '@playwright/test';
import type { APIRequestContext, APIResponse } from '@playwright/test';
import {
  AccountRole,
  AccountStatus,
  createTestUser,
  failSignIns,
  generateEmail,
  generateStrongPassword,
  generateWeakPassword,
  joinEmail,
  readSession,
  readTestEmailDomain,
  resetSignInLockouts,
  sendSignInLockoutReset,
} from '../support/accounts.ts';
import type { Made } from '../support/accounts.ts';
import { readSecondsUntil } from '../support/dates.ts';
import { expect, test as base } from '../support/fixtures.ts';
import { test as lockout } from '../support/fixtures/lockout.ts';
import { hasStatus, HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';

// Sign-in locks belong to the IP address the whole suite shares, so everything of this task that
// signs in or fails to sign in lives in this one file: its tests run one after another.
const test = mergeTests(base, lockout);

const LIMIT = PRODUCT_CONFIG.security.lockout.failedSignIns;
const LOCK_SECONDS = PRODUCT_CONFIG.security.lockout.minutes * 60;
const EMAIL_PATTERN = new RegExp(PRODUCT_CONFIG.accounts.email.pattern);
const MAX_EMAIL = PRODUCT_CONFIG.accounts.email.maxLength;

/** An e-mail of exactly `length` characters that matches the pattern. */
function buildEmailOfLength(length: number): string {
  const domain = `@${readTestEmailDomain()}`;
  return `${'a'.repeat(length - domain.length)}${domain}`;
}

/** Signs in from an address with no earlier failures (the lock is shared by the whole suite). */
async function signInFromCleanAddress(
  api: APIRequestContext,
  credentials: { email: string; password: string }
): Promise<APIResponse> {
  await resetSignInLockouts(api);
  return api.post('auth/sign-in', { data: credentials });
}

for (const role of Object.values(AccountRole)) {
  test(`B-02 AC-1: an ACTIVE ${role} signs in and gets the tokens and its role`, async ({
    api,
    made,
  }) => {
    const user = await createTestUser(api, made, { role });

    const response = await api.post('auth/sign-in', {
      data: { email: user.email, password: user.password },
    });

    expect(response.status()).toBe(HttpStatus.Ok);
    const session = (await response.json()) as ReturnType<typeof readSession>;
    expect(session.user).toMatchObject({ id: user.id, email: user.email, role });
    expect(session.accessToken.length).toBeGreaterThan(0);
    expect(session.refreshToken.length).toBeGreaterThan(0);
    expect(session.refreshToken).not.toBe(session.accessToken);
    expect(readSecondsUntil(session.expiresAt)).toBeGreaterThan(0);
  });
}

const UNKNOWN_PROPERTIES = [
  { property: 'role', value: AccountRole.Admin },
  { property: 'remember', value: true },
];

for (const row of UNKNOWN_PROPERTIES) {
  test(`B-02 AC-1: a body with the property ${row.property} is answered 422 naming it`, async ({
    api,
    made,
  }) => {
    const user = await createTestUser(api, made, { role: AccountRole.Customer });

    const response = await api.post('auth/sign-in', {
      data: { email: user.email, password: user.password, [row.property]: row.value },
    });

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(response))).toContain(row.property);
  });
}

const INVALID_EMAILS = [
  { name: 'has no domain dot', email: joinEmail('guest', 'hotel') },
  { name: 'has no @', email: 'guesthotel.ua' },
  { name: 'has no local part', email: '@hotel.ua' },
  { name: 'has a one-letter top-level domain', email: joinEmail('guest', 'hotel.u') },
  { name: 'has a space', email: 'gu est@hotel.ua' },
  { name: `is longer than ${MAX_EMAIL} characters`, email: buildEmailOfLength(MAX_EMAIL + 1) },
];

for (const row of INVALID_EMAILS) {
  test(`B-02 AC-2: an e-mail that ${row.name} is answered 422 with the field email @BKG-AUTH-002`, async ({
    api,
  }) => {
    const response = await api.post('auth/sign-in', {
      data: { email: row.email, password: generateStrongPassword() },
    });

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(response))).toContain('email');
  });
}

const VALID_EMAILS = [
  { name: 'a plain address', email: generateEmail() },
  { name: `an address of exactly ${MAX_EMAIL} characters`, email: buildEmailOfLength(MAX_EMAIL) },
];

for (const row of VALID_EMAILS) {
  test(`B-02 AC-2: ${row.name} passes the format and fails only as an unknown account @BKG-AUTH-002`, async ({
    api,
  }) => {
    expect(EMAIL_PATTERN.test(row.email)).toBe(true);
    expect(row.email.length).toBeLessThanOrEqual(MAX_EMAIL);

    const response = await api.post('auth/sign-in', {
      data: { email: row.email, password: generateStrongPassword() },
    });

    expect(response.status()).toBe(HttpStatus.Unauthorized);
  });
}

const LEFT_AFTER_ONE_FAILURE = String(LIMIT - 1);

interface Credentials {
  email: string;
  password: string;
}

type CredentialsBuilder = (
  api: APIRequestContext,
  made: Made
) => Credentials | Promise<Credentials>;

function buildUnknownEmail(): Credentials {
  return { email: generateEmail(), password: generateStrongPassword() };
}

async function buildWrongPassword(api: APIRequestContext, made: Made): Promise<Credentials> {
  const user = await createTestUser(api, made, { role: AccountRole.Customer });
  return { email: user.email, password: generateStrongPassword() };
}

function buildRightPasswordOf(status: AccountStatus): CredentialsBuilder {
  return async (api, made) => {
    const user = await createTestUser(api, made, { role: AccountRole.Customer, status });
    return { email: user.email, password: user.password };
  };
}

const REFUSED_ACCOUNTS: { name: string; build: CredentialsBuilder }[] = [
  { name: 'a wrong password', build: buildWrongPassword },
  { name: 'an unknown e-mail', build: buildUnknownEmail },
  {
    name: 'the right password of a BLOCKED account',
    build: buildRightPasswordOf(AccountStatus.Blocked),
  },
  {
    name: 'the right password of an ARCHIVED account',
    build: buildRightPasswordOf(AccountStatus.Archived),
  },
  {
    name: 'the right password of an INVITED account',
    build: buildRightPasswordOf(AccountStatus.Invited),
  },
];

for (const row of REFUSED_ACCOUNTS) {
  test(`B-02 AC-3: ${row.name} is answered 401 with the message of an unknown e-mail and the attempts left`, async ({
    api,
    made,
  }) => {
    const credentials = await row.build(api, made);

    const refused = await signInFromCleanAddress(api, credentials);
    const refusedProblem = await readProblem(refused);
    const unknown = await signInFromCleanAddress(api, buildUnknownEmail());
    const unknownProblem = await readProblem(unknown);

    expect(refused.status()).toBe(HttpStatus.Unauthorized);
    expect(unknown.status()).toBe(HttpStatus.Unauthorized);
    expect(refused.headers()['x-sign-in-attempts-left']).toBe(LEFT_AFTER_ONE_FAILURE);
    expect(refusedProblem.detail).toBe(unknownProblem.detail);
    expect(refusedProblem.detail).toContain(LEFT_AFTER_ONE_FAILURE);
  });
}

test('B-02 AC-3: the right password of an unconfirmed e-mail is answered 403', async ({
  api,
  made,
}) => {
  const user = await createTestUser(api, made, {
    role: AccountRole.Customer,
    emailConfirmed: false,
  });

  const response = await api.post('auth/sign-in', {
    data: { email: user.email, password: user.password },
  });

  expect(response.status()).toBe(HttpStatus.Forbidden);
  expect((await readProblem(response)).status).toBe(HttpStatus.Forbidden);
});

test('B-02 AC-3: a wrong password of an unconfirmed e-mail is still 401, not 403', async ({
  api,
  made,
}) => {
  const user = await createTestUser(api, made, {
    role: AccountRole.Customer,
    emailConfirmed: false,
  });

  const response = await api.post('auth/sign-in', {
    data: { email: user.email, password: generateStrongPassword() },
  });

  expect(response.status()).toBe(HttpStatus.Unauthorized);
  expect(response.headers()['x-sign-in-attempts-left']).toBe(LEFT_AFTER_ONE_FAILURE);
});

test('B-02 AC-3: a password of a weak format is a wrong password (401), not a format error', async ({
  api,
  made,
}) => {
  const user = await createTestUser(api, made, { role: AccountRole.Customer });

  const response = await api.post('auth/sign-in', {
    data: { email: user.email, password: generateWeakPassword() },
  });

  expect(response.status()).toBe(HttpStatus.Unauthorized);
  expect(response.headers()['x-sign-in-attempts-left']).toBe(LEFT_AFTER_ONE_FAILURE);
});

test.describe('lockout after failed sign-ins from one address', () => {
  test('B-02 AC-4: the failed sign-in that reaches the limit is the last 401 and the next is 429 with Retry-After', async ({
    api,
    made,
  }) => {
    const user = await createTestUser(api, made, { role: AccountRole.Customer });
    await failSignIns(api, user.email, LIMIT - 1);

    const last = await api.post('auth/sign-in', {
      data: { email: user.email, password: generateStrongPassword() },
    });
    const locked = await api.post('auth/sign-in', {
      data: { email: user.email, password: generateStrongPassword() },
    });

    expect(last.status()).toBe(HttpStatus.Unauthorized);
    expect(last.headers()['x-sign-in-attempts-left']).toBe('0');
    expect(locked.status()).toBe(HttpStatus.TooManyRequests);
    expect((await readProblem(locked)).status).toBe(HttpStatus.TooManyRequests);
    const retryAfter = Number(locked.headers()['retry-after']);
    expect(Number.isInteger(retryAfter)).toBe(true);
    expect(retryAfter).toBeGreaterThan(0);
    expect(retryAfter).toBeLessThanOrEqual(LOCK_SECONDS);
  });

  test('B-02 AC-4: the right password is answered 429 too while the address is locked', async ({
    api,
    made,
  }) => {
    const user = await createTestUser(api, made, { role: AccountRole.Customer });
    await failSignIns(api, user.email, LIMIT);

    const response = await api.post('auth/sign-in', {
      data: { email: user.email, password: user.password },
    });

    expect(response.status()).toBe(HttpStatus.TooManyRequests);
    expect(response.headers()['retry-after']).toBeDefined();
    expect((await readProblem(response)).status).toBe(HttpStatus.TooManyRequests);
  });

  test('B-02 AC-4: the lock holds for another e-mail from the same address', async ({
    api,
    made,
  }) => {
    const user = await createTestUser(api, made, { role: AccountRole.Customer });
    const other = await createTestUser(api, made, { role: AccountRole.Customer });
    await failSignIns(api, user.email, LIMIT);

    const response = await api.post('auth/sign-in', {
      data: { email: other.email, password: other.password },
    });

    expect(response.status()).toBe(HttpStatus.TooManyRequests);
  });

  test('B-02 AC-4: a successful sign-in between the failures does not reset the count', async ({
    api,
    made,
  }) => {
    const user = await createTestUser(api, made, { role: AccountRole.Customer });
    await failSignIns(api, user.email, LIMIT - 1);
    const success = await api.post('auth/sign-in', {
      data: { email: user.email, password: user.password },
    });
    expect(success.status()).toBe(HttpStatus.Ok);

    const reaching = await api.post('auth/sign-in', {
      data: { email: user.email, password: generateStrongPassword() },
    });
    const locked = await api.post('auth/sign-in', {
      data: { email: user.email, password: user.password },
    });

    expect(reaching.status()).toBe(HttpStatus.Unauthorized);
    expect(reaching.headers()['x-sign-in-attempts-left']).toBe('0');
    expect(locked.status()).toBe(HttpStatus.TooManyRequests);
  });

  test('B-02 AC-4: DELETE /test/sign-in-lockouts lifts the lock and forgets the failures', async ({
    api,
    made,
  }) => {
    const user = await createTestUser(api, made, { role: AccountRole.Customer });
    await failSignIns(api, user.email, LIMIT);
    const locked = await api.post('auth/sign-in', {
      data: { email: user.email, password: user.password },
    });
    expect(locked.status()).toBe(HttpStatus.TooManyRequests);

    const reset = await sendSignInLockoutReset(api);
    expect(reset.status()).toBe(HttpStatus.NoContent);
    const signedIn = await api.post('auth/sign-in', {
      data: { email: user.email, password: user.password },
    });
    const failed = await api.post('auth/sign-in', {
      data: { email: user.email, password: generateStrongPassword() },
    });

    expect(signedIn.status()).toBe(HttpStatus.Ok);
    expect(failed.status()).toBe(HttpStatus.Unauthorized);
    expect(failed.headers()['x-sign-in-attempts-left']).toBe(LEFT_AFTER_ONE_FAILURE);
  });

  test('B-02 AC-4: parallel failed sign-ins are counted exactly - the limit answers 401, the rest 429', async ({
    api,
    made,
  }) => {
    test.setTimeout(30_000);
    const extra = 3;
    const user = await createTestUser(api, made, { role: AccountRole.Customer });

    const responses = await Promise.all(
      Array.from({ length: LIMIT + extra }, () =>
        api.post('auth/sign-in', {
          data: { email: user.email, password: generateStrongPassword() },
        })
      )
    );

    const statuses = responses.map(response => response.status()).sort();
    expect(statuses).toEqual([
      ...Array<number>(LIMIT).fill(HttpStatus.Unauthorized),
      ...Array<number>(extra).fill(HttpStatus.TooManyRequests),
    ]);
    const refused = responses.find(response => hasStatus(response, HttpStatus.TooManyRequests));
    expect((await readProblem(refused!)).status).toBe(HttpStatus.TooManyRequests);
  });
});
