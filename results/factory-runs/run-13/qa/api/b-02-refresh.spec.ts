import type { APIRequestContext } from '@playwright/test';
import { AccountRole, createTestUser, endSession, readSession } from '../support/accounts.ts';
import { readSecondsUntil } from '../support/dates.ts';
import { expect, test } from '../support/fixtures.ts';
import { buildBearer, HttpStatus, readProblem } from '../support/http.ts';
import type { Made, Session } from '../support/accounts.ts';

async function createSession(api: APIRequestContext, made: Made): Promise<Session> {
  return readSession(await createTestUser(api, made, { role: AccountRole.Customer }));
}

test('B-02 AC-6: refresh returns new tokens of the same user', async ({ api, made }) => {
  const session = await createSession(api, made);

  const response = await api.post('auth/refresh', { data: { refreshToken: session.refreshToken } });

  expect(response.status()).toBe(HttpStatus.Ok);
  const refreshed = (await response.json()) as Session;
  expect(refreshed.accessToken).not.toBe(session.accessToken);
  expect(refreshed.refreshToken).not.toBe(session.refreshToken);
  expect(refreshed.user.id).toBe(session.user.id);
  expect(refreshed.user.role).toBe(AccountRole.Customer);
  expect(readSecondsUntil(refreshed.expiresAt)).toBeGreaterThan(0);
});

test('B-02 AC-6: the new access token is accepted by a protected request', async ({
  api,
  made,
}) => {
  const session = await createSession(api, made);
  const response = await api.post('auth/refresh', { data: { refreshToken: session.refreshToken } });
  expect(response.status()).toBe(HttpStatus.Ok);
  const refreshed = (await response.json()) as Session;

  const protectedRequest = await api.post('auth/sign-out', {
    headers: buildBearer(refreshed.accessToken),
  });

  expect(protectedRequest.status()).toBe(HttpStatus.NoContent);
});

test('B-02 AC-6: the new refresh token refreshes again', async ({ api, made }) => {
  const session = await createSession(api, made);
  const first = await api.post('auth/refresh', { data: { refreshToken: session.refreshToken } });
  expect(first.status()).toBe(HttpStatus.Ok);
  const refreshed = (await first.json()) as Session;

  const second = await api.post('auth/refresh', { data: { refreshToken: refreshed.refreshToken } });

  expect(second.status()).toBe(HttpStatus.Ok);
  expect(((await second.json()) as Session).user.id).toBe(session.user.id);
});

test('B-02 AC-6: a used refresh token is answered 401', async ({ api, made }) => {
  const session = await createSession(api, made);
  const first = await api.post('auth/refresh', { data: { refreshToken: session.refreshToken } });
  expect(first.status()).toBe(HttpStatus.Ok);

  const replay = await api.post('auth/refresh', { data: { refreshToken: session.refreshToken } });

  expect(replay.status()).toBe(HttpStatus.Unauthorized);
  expect((await readProblem(replay)).status).toBe(HttpStatus.Unauthorized);
});

test('B-02 AC-6: an unknown refresh token is answered 401', async ({ api }) => {
  const response = await api.post('auth/refresh', {
    data: { refreshToken: 'no-such-refresh-token-0123456789' },
  });

  expect(response.status()).toBe(HttpStatus.Unauthorized);
  expect((await readProblem(response)).status).toBe(HttpStatus.Unauthorized);
});

test('B-02 AC-6: the refresh token of an ended session is answered 401', async ({ api, made }) => {
  const session = await createSession(api, made);
  await endSession(api, session.accessToken);

  const response = await api.post('auth/refresh', { data: { refreshToken: session.refreshToken } });

  expect(response.status()).toBe(HttpStatus.Unauthorized);
  expect((await readProblem(response)).status).toBe(HttpStatus.Unauthorized);
});

test('B-02 AC-6: one refresh token used by parallel requests refreshes exactly once', async ({
  api,
  made,
}) => {
  test.setTimeout(30_000);
  const session = await createSession(api, made);
  const attempts = 4;

  const responses = await Promise.all(
    Array.from({ length: attempts }, () =>
      api.post('auth/refresh', { data: { refreshToken: session.refreshToken } })
    )
  );

  expect(responses.map(response => response.status()).sort()).toEqual([
    HttpStatus.Ok,
    ...Array<number>(attempts - 1).fill(HttpStatus.Unauthorized),
  ]);
});
