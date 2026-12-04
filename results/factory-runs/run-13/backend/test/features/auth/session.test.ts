// UC-5: POST /auth/refresh and POST /auth/sign-out (AC-6, AC-7) — a session ends at once, in every way.
import { describe, expect, it } from 'vitest';
import { UserStatus } from '../../../src/core/db-schema.ts';
import { requirePrincipal, requireRole, Role } from '../../../src/core/security.ts';
import {
  bearer,
  createSignedInUser,
  createTestIp,
  readProblem,
  readSession,
  signIn,
  testApp,
} from '../../support/app.ts';
import { createMovableClock } from '../../support/clock.ts';
import { openTestDb } from '../../support/db.ts';

const START = new Date('2027-03-01T08:00:00Z');
const SECONDS_PER_MINUTE = 60;
const MINUTES_PER_DAY = 1440;

type App = Awaited<ReturnType<typeof testApp>>;

const refresh = (app: App, refreshToken: string) =>
  app.inject({ method: 'POST', url: '/auth/refresh', payload: { refreshToken } });

const signOut = (app: App, accessToken: string) =>
  app.inject({ method: 'POST', url: '/auth/sign-out', headers: bearer({ accessToken }) });

describe('POST /auth/refresh', () => {
  it('B-02 AC-6: gives new tokens of the same session, and the new access token works', async () => {
    const app = await testApp();
    const user = await createSignedInUser(app, Role.Customer);
    const first = readSession(await signIn(app, user));

    const response = await refresh(app, first.refreshToken);

    expect(response.statusCode).toBe(200);
    const next = readSession(response);
    // Under the fixed clock both are issued in the same second: only the token's own id tells them apart.
    expect(next.refreshToken).not.toBe(first.refreshToken);
    expect(next.accessToken).not.toBe(first.accessToken);
    expect(next.expiresAt).toBe(first.expiresAt);
    expect(next.user).toEqual(first.user);
    expect((await signOut(app, next.accessToken)).statusCode).toBe(204);
  });

  it('B-02 AC-6: the used refresh token and an unknown one are answered 401', async () => {
    const app = await testApp();
    const user = await createSignedInUser(app, Role.Customer);
    await refresh(app, user.session.refreshToken);

    const used = await refresh(app, user.session.refreshToken);
    const unknown = await refresh(app, 'not-a-token-of-this-product');

    expect(used.statusCode).toBe(401);
    expect(unknown.statusCode).toBe(401);
    expect(readProblem(used)).toMatchObject({ title: 'Unauthorized', status: 401 });
  });

  it('B-02 AC-6: a body without the token, or with another property, is answered 422 naming it', async () => {
    const app = await testApp();

    const empty = await app.inject({ method: 'POST', url: '/auth/refresh', payload: {} });
    const extra = await app.inject({
      method: 'POST',
      url: '/auth/refresh',
      payload: { refreshToken: 'x', role: 'ADMIN' },
    });

    expect(empty.statusCode).toBe(422);
    expect(readProblem(empty).errors?.[0]?.field).toBe('refreshToken');
    expect(extra.statusCode).toBe(422);
    expect(readProblem(extra).errors?.[0]?.field).toBe('role');
  });

  it('B-02 AC-6: the refresh token of an ended session is answered 401', async () => {
    const app = await testApp();
    const user = await createSignedInUser(app, Role.Customer);
    await signOut(app, user.session.accessToken);

    const response = await refresh(app, user.session.refreshToken);

    expect(response.statusCode).toBe(401);
  });

  it('B-02 AC-6: the refresh token of a session that has lived out its days is answered 401', async () => {
    const clock = createMovableClock(START);
    const app = await testApp({ clock });
    const user = await createSignedInUser(app, Role.Customer);
    clock.addMinutes(app.deps.config.sessionDays * MINUTES_PER_DAY + 1);

    const response = await refresh(app, user.session.refreshToken);

    expect(response.statusCode).toBe(401);
  });

  it.each([UserStatus.Blocked, UserStatus.Archived])(
    'B-02 AC-6: the refresh token of a %s account is answered 401',
    async status => {
      const app = await testApp();
      const db = openTestDb();
      const user = await createSignedInUser(app, Role.Receptionist);
      await db.updateTable('users').set({ status }).where('id', '=', user.id).execute();

      const response = await refresh(app, user.session.refreshToken);

      expect(response.statusCode).toBe(401);
    }
  );

  it('B-02 AC-6: of refreshes sent at once with one token, exactly one gets new tokens', async () => {
    const app = await testApp();
    const user = await createSignedInUser(app, Role.Customer);

    const answers = await Promise.all(
      Array.from({ length: 4 }, () => refresh(app, user.session.refreshToken))
    );

    const codes = answers.map(answer => answer.statusCode).sort();
    expect(codes).toEqual([200, 401, 401, 401]);
  });
});

describe('POST /auth/sign-out and the session check of every protected request', () => {
  it('B-02 AC-7: after sign-out the same access token is answered 401', async () => {
    const app = await testApp();
    const user = await createSignedInUser(app, Role.Customer);

    const out = await signOut(app, user.session.accessToken);
    const again = await signOut(app, user.session.accessToken);

    expect(out.statusCode).toBe(204);
    expect(out.body).toBe('');
    expect(again.statusCode).toBe(401);
  });

  it('B-02 AC-7: a sign-out ends only its own session', async () => {
    const app = await testApp();
    const user = await createSignedInUser(app, Role.Customer);
    const other = readSession(await signIn(app, user));

    await signOut(app, user.session.accessToken);

    expect((await signOut(app, other.accessToken)).statusCode).toBe(204);
  });

  it('B-02 AC-7: a request without a token, with a forged one or with an expired one is answered 401', async () => {
    const clock = createMovableClock(START);
    const app = await testApp({ clock });
    const user = await createSignedInUser(app, Role.Customer);
    const forged = `${user.session.accessToken.split('.')[0] ?? ''}.${'A'.repeat(43)}`;

    const none = await app.inject({ method: 'POST', url: '/auth/sign-out' });
    const garbage = await signOut(app, 'garbage');
    const forgedAnswer = await signOut(app, forged);
    clock.addMinutes(app.deps.config.accessTokenSeconds / SECONDS_PER_MINUTE + 1);
    const expired = await signOut(app, user.session.accessToken);

    expect([none, garbage, forgedAnswer, expired].map(answer => answer.statusCode)).toEqual([
      401, 401, 401, 401,
    ]);
    expect(readProblem(none).title).toBe('Unauthorized');
  });

  it.each([UserStatus.Blocked, UserStatus.Archived])(
    'B-02 AC-7: the access token of an account that is now %s is answered 401 at once',
    async status => {
      const app = await testApp();
      const db = openTestDb();
      const user = await createSignedInUser(app, Role.Receptionist);
      await db.updateTable('users').set({ status }).where('id', '=', user.id).execute();

      const response = await signOut(app, user.session.accessToken);

      expect(response.statusCode).toBe(401);
    }
  );

  it('B-02 AC-1: a route that names roles lets through the role of the account and no other @BKG-AUTH-001', async () => {
    const app = await testApp();
    app.get('/probe/admin', { preHandler: [requirePrincipal, requireRole(Role.Admin)] }, () => ({
      ok: true,
    }));
    const admin = await createSignedInUser(app, Role.Admin);
    const customer = await createSignedInUser(app, Role.Customer);
    const probe = (accessToken: string) =>
      app.inject({ method: 'GET', url: '/probe/admin', headers: bearer({ accessToken }) });

    const allowed = await probe(admin.session.accessToken);
    const forbidden = await probe(customer.session.accessToken);
    const anonymous = await app.inject({ method: 'GET', url: '/probe/admin' });

    expect(allowed.statusCode).toBe(200);
    expect(forbidden.statusCode).toBe(403);
    expect(readProblem(forbidden).rule).toBe('BKG-AUTH-001');
    expect(anonymous.statusCode).toBe(401);
  });
});

describe('the browser calling the API (CORS)', () => {
  it('B-02 AC-4: a preflight of a JSON POST and of a DELETE is allowed for the web origin only', async () => {
    const app = await testApp();
    const { corsOrigin } = app.deps.config;
    const sendPreflight = (method: string, origin: string, url: string) =>
      app.inject({
        method: 'OPTIONS',
        url,
        headers: {
          origin,
          'access-control-request-method': method,
          'access-control-request-headers': 'authorization,content-type',
        },
      });

    const signInAllowed = await sendPreflight('POST', corsOrigin, '/auth/sign-in');
    const deleteAllowed = await sendPreflight('DELETE', corsOrigin, '/test/sign-in-lockouts');
    const foreign = await sendPreflight('POST', 'https://evil.example.com', '/auth/sign-in');

    expect(signInAllowed.headers['access-control-allow-origin']).toBe(corsOrigin);
    expect(deleteAllowed.headers['access-control-allow-methods']).toContain('DELETE');
    // The one configured origin is all the API ever names: the browser refuses any other.
    expect(foreign.headers['access-control-allow-origin']).toBe(corsOrigin);
  });

  it('B-02 AC-4: the web client may read the attempts left and the retry-after', async () => {
    const app = await testApp();

    const response = await app.inject({
      method: 'POST',
      url: '/auth/sign-in',
      payload: { email: 'nobody@hotel.ua', password: 'Nobody#1' },
      headers: { origin: app.deps.config.corsOrigin },
      remoteAddress: createTestIp(),
    });

    const exposed = String(response.headers['access-control-expose-headers']).toLowerCase();
    expect(exposed).toContain('x-sign-in-attempts-left');
    expect(exposed).toContain('retry-after');
  });
});
