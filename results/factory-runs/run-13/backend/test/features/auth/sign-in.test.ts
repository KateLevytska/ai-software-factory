// UC-5: POST /auth/sign-in (AC-1 … AC-5) — the formats, the one answer for every refusal, the lockout.
import { sql } from 'kysely';
import { describe, expect, it } from 'vitest';
import { UserStatus } from '../../../src/core/db-schema.ts';
import { PRODUCT_CONFIG } from '../../../src/core/product.config.ts';
import { Role } from '../../../src/core/security.ts';
import { createMovableClock } from '../../support/clock.ts';
import {
  createTestIp,
  createUser,
  readProblem,
  readProblemFields,
  readSession,
  signIn,
  testApp,
  TODAY,
} from '../../support/app.ts';
import { openTestDb } from '../../support/db.ts';

const { failedSignIns: LIMIT, minutes: LOCK_MINUTES } = PRODUCT_CONFIG.security.lockout;
const SECONDS_PER_MINUTE = 60;
const MS_PER_SECOND = 1000;
/** How often the test asks the database whether the request is waiting: a request is a few polls away. */
const MAX_POLLS = 100_000;
const ATTEMPTS_HEADER = 'x-sign-in-attempts-left';
const WRONG = 'Wrong#Password1';

describe('POST /auth/sign-in', () => {
  it.each(Object.values(Role))(
    'B-02 AC-1: an ACTIVE %s signs in and the answer names the account’s role @BKG-AUTH-001',
    async role => {
      const app = await testApp();
      const user = await createUser(app, { role, firstName: 'Olena', lastName: 'Koval' });

      const response = await signIn(app, { email: user.email, password: user.password });

      expect(response.statusCode).toBe(200);
      const session = readSession(response);
      expect(session.user).toEqual({
        id: user.id,
        role,
        firstName: 'Olena',
        lastName: 'Koval',
        email: user.email,
      });
      expect(session.accessToken).toEqual(expect.any(String));
      expect(session.refreshToken).toEqual(expect.any(String));
      // The fixed clock's instant (noon of TODAY) plus the token's life: never the machine's time.
      const signedInAt = new Date(`${TODAY}T12:00:00Z`).getTime();
      expect(session.expiresAt).toBe(
        new Date(signedInAt + app.deps.config.accessTokenSeconds * MS_PER_SECOND).toISOString()
      );
    }
  );

  it('B-02 AC-1: the e-mail is found whatever its letter case', async () => {
    const app = await testApp();
    const user = await createUser(app, { role: Role.Customer, email: 'Mixed.Case@hotel.ua' });

    const response = await signIn(app, { email: 'mixed.CASE@hotel.ua', password: user.password });

    expect(response.statusCode).toBe(200);
    expect(readSession(response).user.id).toBe(user.id);
  });

  it('B-02 AC-1: a role or another unknown property is answered 422 naming it, and nobody signs in', async () => {
    const app = await testApp();
    const user = await createUser(app, { role: Role.Customer });

    for (const extra of ['role', 'portal']) {
      const response = await app.inject({
        method: 'POST',
        url: '/auth/sign-in',
        payload: { email: user.email, password: user.password, [extra]: 'ADMIN' },
        remoteAddress: createTestIp(),
      });

      expect(response.statusCode).toBe(422);
      expect(response.headers['content-type']).toContain('application/problem+json');
      expect(readProblemFields(response)).toEqual([extra]);
    }
  });

  it('B-02 AC-1: a missing field is named by its field', async () => {
    const app = await testApp();

    const response = await app.inject({ method: 'POST', url: '/auth/sign-in', payload: {} });

    expect(response.statusCode).toBe(422);
    expect(readProblemFields(response)).toEqual(['email', 'password']);
  });

  it.each([
    ['without a domain', 'guest@hotel'],
    ['without an at sign', 'guest.hotel.ua'],
    ['blank', ''],
    ['with a space', 'guest @hotel.ua'],
    ['longer than the limit', `${'a'.repeat(PRODUCT_CONFIG.accounts.email.maxLength)}@hotel.ua`],
  ])(
    'B-02 AC-2: an e-mail %s is answered 422 with the field email, and counts as no failed sign-in @BKG-AUTH-002',
    async (_case, email) => {
      const app = await testApp();
      const ip = createTestIp();

      const response = await signIn(app, { email, password: WRONG }, ip);
      const next = await signIn(app, { email: 'nobody@hotel.ua', password: WRONG }, ip);

      expect(response.statusCode).toBe(422);
      expect(readProblemFields(response)).toContain('email');
      expect(next.headers[ATTEMPTS_HEADER]).toBe(String(LIMIT - 1));
    }
  );

  it('B-02 AC-2: an e-mail of the accepted format reaches the credentials check @BKG-AUTH-002', async () => {
    const app = await testApp();

    const response = await signIn(app, { email: 'guest@hotel.ua', password: WRONG });

    expect(response.statusCode).toBe(401);
  });

  it('B-02 AC-3: a wrong password, an unknown e-mail and every state that cannot sign in are one 401 with the attempts left', async () => {
    const app = await testApp();
    const customer = await createUser(app, { role: Role.Customer });
    const cases = [
      { email: customer.email, password: WRONG },
      { email: `nobody-${customer.id}@hotel.ua`, password: customer.password },
      ...(await Promise.all(
        [UserStatus.Blocked, UserStatus.Archived, UserStatus.Invited].map(async status => {
          const user = await createUser(app, { role: Role.Receptionist, status });
          return { email: user.email, password: user.password };
        })
      )),
    ];

    const answers = [];
    for (const credentials of cases) answers.push(await signIn(app, credentials));

    for (const answer of answers) {
      expect(answer.statusCode).toBe(401);
      expect(answer.headers[ATTEMPTS_HEADER]).toBe(String(LIMIT - 1));
      expect(readProblem(answer)).toEqual(readProblem(answers[0] as typeof answer));
      expect(readProblem(answer).detail).toContain(String(LIMIT - 1));
    }
  });

  it('B-02 AC-3: the right password of an unconfirmed e-mail is a 403, a wrong one still a 401', async () => {
    const app = await testApp();
    const user = await createUser(app, { role: Role.Customer, emailConfirmed: false });
    const ip = createTestIp();

    const right = await signIn(app, { email: user.email, password: user.password }, ip);
    const wrong = await signIn(app, { email: user.email, password: WRONG }, ip);

    expect(right.statusCode).toBe(403);
    expect(right.headers[ATTEMPTS_HEADER]).toBeUndefined();
    expect(wrong.statusCode).toBe(401);
    expect(wrong.headers[ATTEMPTS_HEADER]).toBe(String(LIMIT - 1));
  });

  it('B-02 AC-3: a sign-in stores when the account last signed in', async () => {
    const app = await testApp();
    const db = openTestDb();
    const user = await createUser(app, { role: Role.Customer });

    await signIn(app, { email: user.email, password: user.password });

    const row = await db
      .selectFrom('users')
      .select('last_sign_in_at')
      .where('id', '=', user.id)
      .executeTakeFirstOrThrow();
    expect(row.last_sign_in_at).toEqual(new Date('2027-03-01T12:00:00Z'));
  });
});

describe('the lockout after failed sign-ins', () => {
  it(`B-02 AC-4: ${LIMIT} failed sign-ins lock the address, also against the right password, and a success between does not reset the count`, async () => {
    const app = await testApp();
    const user = await createUser(app, { role: Role.Customer });
    const ip = createTestIp();
    const wrong = { email: user.email, password: WRONG };
    const right = { email: user.email, password: user.password };

    const left: unknown[] = [];
    for (let attempt = 1; attempt <= LIMIT; attempt++) {
      left.push((await signIn(app, wrong, ip)).headers[ATTEMPTS_HEADER]);
      if (attempt === 1) expect((await signIn(app, right, ip)).statusCode).toBe(200);
    }
    const locked = await signIn(app, right, ip);
    const another = await signIn(app, right);

    expect(left).toEqual(Array.from({ length: LIMIT }, (_, index) => String(LIMIT - 1 - index)));
    expect(locked.statusCode).toBe(429);
    expect(locked.headers['retry-after']).toBe(String(LOCK_MINUTES * SECONDS_PER_MINUTE));
    expect(readProblem(locked)).toMatchObject({ title: 'TooManyRequests', status: 429 });
    expect(another.statusCode).toBe(200);
  });

  it('B-02 AC-4: DELETE /test/sign-in-lockouts forgets the failures and opens the address', async () => {
    const app = await testApp();
    const user = await createUser(app, { role: Role.Customer });
    const ip = createTestIp();
    for (let attempt = 0; attempt < LIMIT; attempt++)
      await signIn(app, { email: user.email, password: WRONG }, ip);
    const right = { email: user.email, password: user.password };
    expect((await signIn(app, right, ip)).statusCode).toBe(429);

    const reset = await app.inject({ method: 'DELETE', url: '/test/sign-in-lockouts' });

    expect(reset.statusCode).toBe(204);
    expect(reset.body).toBe('');
    expect((await signIn(app, right, ip)).statusCode).toBe(200);
  });

  it(`B-02 AC-4: ${LIMIT + 3} wrong passwords sent at once are ${LIMIT} refusals and the rest locked, none a 500`, async () => {
    const app = await testApp();
    const db = openTestDb();
    const user = await createUser(app, { role: Role.Customer });
    const ip = createTestIp();

    const answers = await Promise.all(
      Array.from({ length: LIMIT + 3 }, () =>
        signIn(app, { email: user.email, password: WRONG }, ip)
      )
    );

    const codes = answers.map(answer => answer.statusCode);
    expect(codes.filter(code => code === 401)).toHaveLength(LIMIT);
    expect(codes.filter(code => code === 429)).toHaveLength(3);
    expect(codes.filter(code => code >= 500)).toHaveLength(0);
    const stored = await db
      .selectFrom('sign_in_failures')
      .select('id')
      .where('ip', '=', ip)
      .execute();
    expect(stored).toHaveLength(LIMIT);
    const attemptsLeft = answers
      .filter(answer => answer.statusCode === 401)
      .map(answer => Number(answer.headers[ATTEMPTS_HEADER]))
      .sort();
    expect(attemptsLeft).toEqual(Array.from({ length: LIMIT }, (_, index) => index));
  });

  it(`B-02 AC-5: the lock lasts ${LOCK_MINUTES} minutes from the failure that reached the limit, not from the first`, async () => {
    const clock = createMovableClock(new Date('2027-03-01T08:00:00Z'));
    const app = await testApp({ clock });
    const user = await createUser(app, { role: Role.Customer });
    const ip = createTestIp();
    const wrong = { email: user.email, password: WRONG };
    const right = { email: user.email, password: user.password };

    await signIn(app, wrong, ip);
    clock.addMinutes(LOCK_MINUTES / 2);
    for (let attempt = 1; attempt < LIMIT; attempt++) await signIn(app, wrong, ip);
    // The first failure is now older than the window, the lock — set by the last one — is not over.
    clock.addMinutes(LOCK_MINUTES / 2 + 1);
    const stillLocked = await signIn(app, right, ip);
    clock.addMinutes(LOCK_MINUTES / 2 - 2);
    const lastMinute = await signIn(app, right, ip);
    clock.addMinutes(1);
    const open = await signIn(app, right, ip);

    expect(stillLocked.statusCode).toBe(429);
    expect(stillLocked.headers['retry-after']).toBe(
      String((LOCK_MINUTES / 2 - 1) * SECONDS_PER_MINUTE)
    );
    expect(lastMinute.statusCode).toBe(429);
    expect(lastMinute.headers['retry-after']).toBe(String(SECONDS_PER_MINUTE));
    expect(open.statusCode).toBe(200);
  });

  it('B-02 AC-5: after the lock the count starts again', async () => {
    const clock = createMovableClock(new Date('2027-03-01T08:00:00Z'));
    const app = await testApp({ clock });
    const user = await createUser(app, { role: Role.Customer });
    const ip = createTestIp();
    for (let attempt = 0; attempt < LIMIT; attempt++)
      await signIn(app, { email: user.email, password: WRONG }, ip);

    clock.addMinutes(LOCK_MINUTES);
    const first = await signIn(app, { email: user.email, password: WRONG }, ip);

    expect(first.statusCode).toBe(401);
    expect(first.headers[ATTEMPTS_HEADER]).toBe(String(LIMIT - 1));
  });
});

type App = Awaited<ReturnType<typeof testApp>>;
type Credentials = { email: string; password: string };

/** Returns when a request of the database waits for an advisory lock: the sign-in is at the address's lock. */
async function waitUntilBlockedOnLock(db: ReturnType<typeof openTestDb>): Promise<void> {
  for (let poll = 0; poll < MAX_POLLS; poll++) {
    const { rows } = await sql<{ waiting: string }>`
      SELECT count(*) AS waiting FROM pg_locks WHERE locktype = 'advisory' AND NOT granted`.execute(
      db
    );
    if (Number(rows[0]?.waiting) > 0) return;
  }
  throw new Error('the sign-in never reached the lock of its address');
}

/**
 * Sends the credentials while the test holds the address's lock, waits until the request has passed its
 * first check and stands at the lock, then stores LIMIT failures for the address and lets it go: the
 * limit is reached while the request is in flight, whatever the order of the real requests would be.
 */
async function signInWhileLimitIsReached(app: App, credentials: Credentials, ip: string) {
  const db = openTestDb();
  const failedAt = app.deps.clock.realNow();
  const { pending } = await db.transaction().execute(async trx => {
    await sql`SELECT pg_advisory_xact_lock(hashtextextended(${ip}, 0))`.execute(trx);
    const request = signIn(app, credentials, ip);
    await waitUntilBlockedOnLock(db);
    await trx
      .insertInto('sign_in_failures')
      .values(Array.from({ length: LIMIT }, () => ({ ip, failed_at: failedAt })))
      .execute();
    return { pending: request };
  });
  return pending;
}

describe('the lockout when the limit is reached while the right password is checked', () => {
  it.each([
    ['a confirmed account', {}, 1],
    ['an account with an unconfirmed e-mail, which is no 403 either', { emailConfirmed: false }, 0],
  ])(
    'B-02 AC-4: the right password of %s, past its first check when the limit is reached, gets 429 and no session',
    async (_case, state, sessionsBefore) => {
      const app = await testApp();
      const db = openTestDb();
      const user = await createUser(app, { role: Role.Customer, ...state });

      const answer = await signInWhileLimitIsReached(app, user, createTestIp());

      expect(answer.statusCode).toBe(429);
      expect(answer.headers['retry-after']).toBe(String(LOCK_MINUTES * SECONDS_PER_MINUTE));
      const sessions = await db
        .selectFrom('sessions')
        .select('id')
        .where('user_id', '=', user.id)
        .execute();
      expect(sessions).toHaveLength(sessionsBefore);
    }
  );
});
