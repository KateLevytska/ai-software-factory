// B-03 AC-1, AC-2: PUT and DELETE /test/clock — the product's now moves, the sessions and the sign-in lock do not.
import { describe, expect, it } from 'vitest';
import { PRODUCT_CONFIG } from '../../../src/core/product.config.ts';
import { Role } from '../../../src/core/security.ts';
import {
  bearer,
  createSignedInUser,
  createTestIp,
  createUser,
  readProblem,
  readProblemFields,
  readSession,
  signIn,
  testApp,
  TODAY,
} from '../../support/app.ts';

const { failedSignIns: LIMIT } = PRODUCT_CONFIG.security.lockout;
const KYIV = 'Europe/Kyiv';
const WRONG = 'Wrong#Password1';

type App = Awaited<ReturnType<typeof testApp>>;

const setClock = (app: App, payload: unknown) =>
  app.inject({ method: 'PUT', url: '/test/clock', payload: payload as object });

const resetClock = (app: App) => app.inject({ method: 'DELETE', url: '/test/clock' });

describe('PUT /test/clock', () => {
  it('B-03 AC-1: sets the product’s now and answers it', async () => {
    const app = await testApp();

    const response = await setClock(app, { now: '2030-06-15T09:30:00Z' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ now: '2030-06-15T09:30:00.000Z' });
    expect(app.deps.clock.now()).toEqual(new Date('2030-06-15T09:30:00Z'));
  });

  it('B-03 AC-1: an instant with an offset is the same instant, answered in UTC, and its day is the hotel’s @BKG-INV-004', async () => {
    const app = await testApp();

    // 00:30 in Kyiv on 2 March is 22:30 UTC on 1 March: the server's own day would be the wrong one.
    const response = await setClock(app, { now: '2027-03-02T00:30:00+02:00' });

    expect(response.json()).toEqual({ now: '2027-03-01T22:30:00.000Z' });
    expect(app.deps.clock.today(KYIV)).toBe('2027-03-02');
    expect(app.deps.clock.today('UTC')).toBe('2027-03-01');
  });

  it.each([
    ['text that is not an instant', { now: 'tomorrow' }],
    ['a date without a time', { now: '2030-06-15' }],
    ['an instant without an offset', { now: '2030-06-15T09:30:00' }],
    ['a day that does not exist', { now: '2030-02-30T09:30:00Z' }],
    ['a number', { now: 1_900_000_000 }],
    ['no instant', {}],
    ['a null', { now: null }],
  ])('B-03 AC-1: %s is a 422 at the field now, and the clock stays', async (_case, payload) => {
    const app = await testApp();

    const response = await setClock(app, payload);

    expect(response.statusCode).toBe(422);
    expect(readProblemFields(response)).toEqual(['now']);
    expect(app.deps.clock.today(KYIV)).toBe(TODAY);
  });

  it('B-03 AC-1: an unknown property is a 422 naming it', async () => {
    const app = await testApp();

    const response = await setClock(app, { now: '2030-06-15T09:30:00Z', zone: KYIV });

    expect(response.statusCode).toBe(422);
    expect(readProblemFields(response)).toEqual(['zone']);
  });

  it('B-03 AC-1: a leap second is a date-time to the schema and no instant: 422 at now, not a 500', async () => {
    const app = await testApp();

    const response = await setClock(app, { now: '2016-12-31T23:59:60Z' });

    expect(response.statusCode).toBe(422);
    expect(readProblem(response).errors).toEqual([
      { field: 'now', message: 'now is not an instant.' },
    ]);
  });
});

describe('DELETE /test/clock', () => {
  it('B-03 AC-1: gives the product’s now back to the clock the app runs on', async () => {
    const app = await testApp();
    const before = app.deps.clock.now();
    await setClock(app, { now: '2030-06-15T09:30:00Z' });

    const response = await resetClock(app);

    expect(response.statusCode).toBe(204);
    expect(response.body).toBe('');
    expect(app.deps.clock.now()).toEqual(before);
    expect(app.deps.clock.today(KYIV)).toBe(TODAY);
  });

  it('B-03 AC-1: resetting a clock that was never set is not an error', async () => {
    const app = await testApp();

    expect((await resetClock(app)).statusCode).toBe(204);
  });

  it('B-03 AC-1: the routes exist only with test support', async () => {
    const app = await testApp({ enableTestSupport: false });

    expect((await setClock(app, { now: '2030-06-15T09:30:00Z' })).statusCode).toBe(404);
    expect((await resetClock(app)).statusCode).toBe(404);
  });

  it('B-03 AC-1: a preflight of PUT and DELETE is allowed for the web origin only', async () => {
    const app = await testApp();
    const { corsOrigin } = app.deps.config;
    const sendPreflight = (origin: string, method: string) =>
      app.inject({
        method: 'OPTIONS',
        url: '/test/clock',
        headers: {
          origin,
          'access-control-request-method': method,
          'access-control-request-headers': 'content-type',
        },
      });

    for (const method of ['PUT', 'DELETE']) {
      const allowed = await sendPreflight(corsOrigin, method);
      expect(allowed.headers['access-control-allow-origin']).toBe(corsOrigin);
      expect(allowed.headers['access-control-allow-methods']).toContain(method);
    }
    const other = await sendPreflight('https://evil.example', 'PUT');
    // The answer names the web origin only: the browser refuses it for any other.
    expect(other.headers['access-control-allow-origin']).toBe(corsOrigin);
  });
});

describe('the sessions and the sign-in lock keep the real clock', () => {
  it.each([
    ['a year after', '2028-03-01T12:00:00Z'],
    ['years before', '2020-01-01T00:00:00Z'],
  ])(
    'B-03 AC-2: a session made before the clock is set %s still works, and refreshes',
    async (_case, now) => {
      const app = await testApp();
      const user = await createSignedInUser(app, Role.Customer);
      const issued = new Date(user.session.expiresAt);

      await setClock(app, { now });

      const refreshed = await app.inject({
        method: 'POST',
        url: '/auth/refresh',
        payload: { refreshToken: user.session.refreshToken },
      });
      const signedOut = await app.inject({
        method: 'POST',
        url: '/auth/sign-out',
        headers: bearer(readSession(refreshed)),
      });
      expect(refreshed.statusCode).toBe(200);
      // The new access token is dated on the real clock too: the same day as the first one, not as `now`.
      expect(new Date(readSession(refreshed).expiresAt).getTime()).toBeGreaterThanOrEqual(
        issued.getTime()
      );
      expect(signedOut.statusCode).toBe(204);
    }
  );

  it('B-03 AC-2: the access token of a session made before works after the clock is set far ahead of its expiry', async () => {
    const app = await testApp();
    const user = await createSignedInUser(app, Role.Customer);

    await setClock(app, { now: '2040-01-01T00:00:00Z' });
    const signedOut = await app.inject({
      method: 'POST',
      url: '/auth/sign-out',
      headers: bearer(user.session),
    });

    expect(signedOut.statusCode).toBe(204);
  });

  it('B-03 AC-2: a session made after the clock is set is real too: it is not expired by a now in the past', async () => {
    const app = await testApp();
    await setClock(app, { now: '2020-01-01T00:00:00Z' });
    const user = await createUser(app, { role: Role.Customer });

    const response = await signIn(app, user);

    expect(response.statusCode).toBe(200);
    const signedOut = await app.inject({
      method: 'POST',
      url: '/auth/sign-out',
      headers: bearer(readSession(response)),
    });
    expect(signedOut.statusCode).toBe(204);
  });

  it('B-03 AC-2: the lock of an address stays when the clock is set past its window', async () => {
    const app = await testApp();
    const user = await createUser(app, { role: Role.Customer });
    const ip = createTestIp();
    for (let attempt = 0; attempt < LIMIT; attempt++)
      await signIn(app, { email: user.email, password: WRONG }, ip);
    expect((await signIn(app, user, ip)).statusCode).toBe(429);

    await setClock(app, { now: '2040-01-01T00:00:00Z' });

    expect((await signIn(app, user, ip)).statusCode).toBe(429);
  });
});
