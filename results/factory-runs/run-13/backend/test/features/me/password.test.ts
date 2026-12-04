// B-07 AC-4: PUT /me/password — a new password for the signed-in user, the other sessions ended.
import type { FastifyInstance } from 'fastify';
import { describe, expect, it } from 'vitest';
import { PRODUCT_CONFIG } from '../../../src/core/product.config.ts';
import { Role } from '../../../src/core/security.ts';
import {
  bearer,
  createSignedInUser,
  readProblem,
  readProblemFields,
  readSession,
  signIn,
  testApp,
} from '../../support/app.ts';

const NEW_PASSWORD = 'Brand#New2027';
const OTHER_NEW_PASSWORD = 'Other#New2027';

const putPassword = (app: FastifyInstance, headers: Record<string, string>, payload: unknown) =>
  app.inject({
    method: 'PUT',
    url: '/me/password',
    headers,
    payload: payload as Record<string, unknown>,
  });

const readProfileStatus = async (app: FastifyInstance, headers: Record<string, string>) =>
  (await app.inject({ method: 'GET', url: '/me', headers })).statusCode;

describe('PUT /me/password', () => {
  it('B-07 AC-4: the right current password sets the new one: sign-in works with it and not with the old one @BKG-AUTH-003', async () => {
    const app = await testApp();
    const user = await createSignedInUser(app, Role.Customer);

    const response = await putPassword(app, bearer(user.session), {
      currentPassword: user.password,
      password: NEW_PASSWORD,
    });

    expect(response.statusCode).toBe(204);
    expect(response.body).toBe('');
    expect((await signIn(app, { email: user.email, password: NEW_PASSWORD })).statusCode).toBe(200);
    expect((await signIn(app, { email: user.email, password: user.password })).statusCode).toBe(
      401
    );
  });

  it('B-07 AC-4: the account’s other sessions end and the one that changed the password goes on', async () => {
    const app = await testApp();
    const user = await createSignedInUser(app, Role.Receptionist);
    const other = readSession(await signIn(app, { email: user.email, password: user.password }));
    const another = createSignedInUser(app, Role.Receptionist);
    const bystander = await another;
    expect(await readProfileStatus(app, bearer(other))).toBe(200);

    await putPassword(app, bearer(user.session), {
      currentPassword: user.password,
      password: NEW_PASSWORD,
    });

    expect(await readProfileStatus(app, bearer(user.session))).toBe(200);
    expect(await readProfileStatus(app, bearer(other))).toBe(401);
    // Another account's session is not touched, and the ended one cannot refresh.
    expect(await readProfileStatus(app, bearer(bystander.session))).toBe(200);
    const refreshed = await app.inject({
      method: 'POST',
      url: '/auth/refresh',
      payload: { refreshToken: other.refreshToken },
    });
    expect(refreshed.statusCode).toBe(401);
  });

  it('B-07 AC-4: a wrong current password is 422 with the field currentPassword and nothing changes', async () => {
    const app = await testApp();
    const user = await createSignedInUser(app, Role.Customer);
    const other = readSession(await signIn(app, { email: user.email, password: user.password }));

    const response = await putPassword(app, bearer(user.session), {
      currentPassword: 'Wrong#Pass2027',
      password: NEW_PASSWORD,
    });

    expect(response.statusCode).toBe(422);
    expect(readProblemFields(response)).toEqual(['currentPassword']);
    expect(readProblem(response).detail).toBeTruthy();
    expect((await signIn(app, { email: user.email, password: user.password })).statusCode).toBe(
      200
    );
    expect((await signIn(app, { email: user.email, password: NEW_PASSWORD })).statusCode).toBe(401);
    expect(await readProfileStatus(app, bearer(other))).toBe(200);
  });

  const weak: [string, string][] = [
    ['password1', 'no uppercase letter and no special character'],
    ['12345678', 'only digits'],
    ['Short#1a', 'one character short of the minimum'],
    [`Aa#1${'a'.repeat(PRODUCT_CONFIG.accounts.password.maxLength - 3)}`, 'one over the maximum'],
    ['Hotel2026', 'no special character'],
  ];
  for (const [password, why] of weak) {
    it(`B-07 AC-4: a new password outside DEF-ACC-02 (${why}) is 422 with the field password and nothing changes @BKG-AUTH-003`, async () => {
      const app = await testApp();
      const user = await createSignedInUser(app, Role.Customer);
      const { minLength } = PRODUCT_CONFIG.accounts.password;
      // The "short" case is only short when the minimum is the one it was written for.
      const candidate = password === 'Short#1a' ? 'Aa#1'.padEnd(minLength - 1, 'a') : password;

      const response = await putPassword(app, bearer(user.session), {
        currentPassword: user.password,
        password: candidate,
      });

      expect(response.statusCode).toBe(422);
      expect(readProblemFields(response)).toEqual(['password']);
      expect((await signIn(app, { email: user.email, password: user.password })).statusCode).toBe(
        200
      );
    });
  }

  it('B-07 AC-4: both fields wrong are named together; a missing field or an unknown one is 422 naming it', async () => {
    const app = await testApp();
    const user = await createSignedInUser(app, Role.Customer);
    const headers = bearer(user.session);

    const missing = await putPassword(app, headers, { password: NEW_PASSWORD });
    const extra = await putPassword(app, headers, {
      currentPassword: user.password,
      password: NEW_PASSWORD,
      email: 'someone@hotel.ua',
    });
    const empty = await putPassword(app, headers, { currentPassword: '', password: NEW_PASSWORD });

    expect(missing.statusCode).toBe(422);
    expect(readProblemFields(missing)).toEqual(['currentPassword']);
    expect(readProblemFields(extra)).toEqual(['email']);
    expect(readProblemFields(empty)).toEqual(['currentPassword']);
    expect((await signIn(app, { email: user.email, password: user.password })).statusCode).toBe(
      200
    );
  });

  it('B-07 AC-4: without a session it is 401', async () => {
    const app = await testApp();
    const user = await createSignedInUser(app, Role.Customer);

    const response = await putPassword(
      app,
      {},
      {
        currentPassword: user.password,
        password: NEW_PASSWORD,
      }
    );

    expect(response.statusCode).toBe(401);
    expect((await signIn(app, { email: user.email, password: user.password })).statusCode).toBe(
      200
    );
  });

  it('B-07 AC-4: two changes at once with the same current password: one is accepted, the other is 422 and none is 500 @BKG-AUTH-003', async () => {
    const app = await testApp();
    const user = await createSignedInUser(app, Role.Customer);
    const change = (password: string) =>
      putPassword(app, bearer(user.session), { currentPassword: user.password, password });

    const answers = await Promise.all([change(NEW_PASSWORD), change(OTHER_NEW_PASSWORD)]);

    // The second change waits for the account's row and then compares with the hash the first stored.
    expect(answers.map(answer => answer.statusCode).sort()).toEqual([204, 422]);
    const refused = answers.find(answer => answer.statusCode === 422)!;
    expect(readProblemFields(refused)).toEqual(['currentPassword']);
    const accepted = answers[0].statusCode === 204 ? NEW_PASSWORD : OTHER_NEW_PASSWORD;
    const rejected = accepted === NEW_PASSWORD ? OTHER_NEW_PASSWORD : NEW_PASSWORD;
    expect((await signIn(app, { email: user.email, password: accepted })).statusCode).toBe(200);
    expect((await signIn(app, { email: user.email, password: rejected })).statusCode).toBe(401);
  });
});
