import { AccountRole, createTestUser, readSession } from '../support/accounts.ts';
import { expect, test } from '../support/fixtures.ts';
import { buildBearer, HttpStatus, readProblem } from '../support/http.ts';

test('B-02 AC-7: sign-out ends the session with 204', async ({ api, made }) => {
  const session = readSession(await createTestUser(api, made, { role: AccountRole.Customer }));

  const response = await api.post('auth/sign-out', { headers: buildBearer(session.accessToken) });

  expect(response.status()).toBe(HttpStatus.NoContent);
});

test('B-02 AC-7: after sign-out the same access token is answered 401', async ({ api, made }) => {
  const session = readSession(await createTestUser(api, made, { role: AccountRole.Customer }));
  const out = await api.post('auth/sign-out', { headers: buildBearer(session.accessToken) });
  expect(out.status()).toBe(HttpStatus.NoContent);

  const next = await api.post('auth/sign-out', { headers: buildBearer(session.accessToken) });

  expect(next.status()).toBe(HttpStatus.Unauthorized);
  expect((await readProblem(next)).status).toBe(HttpStatus.Unauthorized);
});

test('B-02 AC-7: a protected request without a token is answered 401', async ({ api }) => {
  const response = await api.post('auth/sign-out');

  expect(response.status()).toBe(HttpStatus.Unauthorized);
  expect((await readProblem(response)).status).toBe(HttpStatus.Unauthorized);
});
