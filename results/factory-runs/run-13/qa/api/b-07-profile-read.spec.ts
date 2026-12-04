import { AccountRole } from '../support/accounts.ts';
import { expect, test } from '../support/fixtures.ts';
import { HttpStatus, readProblem } from '../support/http.ts';
import { createSignedInUser, readProfileBody, sendProfileRead } from '../support/profile.ts';

for (const role of Object.values(AccountRole)) {
  test(`B-07 AC-1: GET /me of a ${role} returns the own profile @BKG-AUTH-001`, async ({
    api,
    made,
  }) => {
    const { user, token } = await createSignedInUser(api, made, {
      role,
      firstName: 'Olena',
      lastName: 'Kovalenko',
    });

    const response = await sendProfileRead(api, token);

    expect(response.status()).toBe(HttpStatus.Ok);
    const profile = await readProfileBody(response);
    expect(profile.id).toBe(user.id);
    expect(profile.role).toBe(role);
    expect(profile.firstName).toBe('Olena');
    expect(profile.lastName).toBe('Kovalenko');
    expect(profile.email).toBe(user.email);
    expect(profile.emailConfirmed).toBe(true);
    expect(profile.phone).toBeNull();
    expect(profile.photo).toBeUndefined();
  });
}

test('B-07 AC-1: two users each read their own profile only @BKG-AUTH-001', async ({
  api,
  made,
}) => {
  const first = await createSignedInUser(api, made, AccountRole.Customer);
  const second = await createSignedInUser(api, made, AccountRole.Customer);

  const firstResponse = await sendProfileRead(api, first.token);
  const secondResponse = await sendProfileRead(api, second.token);

  expect(firstResponse.status()).toBe(HttpStatus.Ok);
  expect(secondResponse.status()).toBe(HttpStatus.Ok);
  const firstProfile = await readProfileBody(firstResponse);
  const secondProfile = await readProfileBody(secondResponse);
  expect(firstProfile.id).toBe(first.user.id);
  expect(firstProfile.email).toBe(first.user.email);
  expect(secondProfile.id).toBe(second.user.id);
  expect(secondProfile.email).toBe(second.user.email);
});

test('B-07 AC-1: GET /me without a session is answered 401', async ({ api }) => {
  const response = await sendProfileRead(api);

  expect(response.status()).toBe(HttpStatus.Unauthorized);
  expect((await readProblem(response)).status).toBe(HttpStatus.Unauthorized);
});

test('B-07 AC-1: GET /me with an unknown token is answered 401', async ({ api }) => {
  const response = await sendProfileRead(api, 'not-a-token');

  expect(response.status()).toBe(HttpStatus.Unauthorized);
  expect((await readProblem(response)).status).toBe(HttpStatus.Unauthorized);
});
