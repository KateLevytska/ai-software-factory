import type { APIRequestContext, APIResponse } from '@playwright/test';
import {
  AccountRole,
  generateStrongPassword,
  sendRefresh,
  sendSignIn,
  signIn,
  type Session,
} from '../support/accounts.ts';
import { mergeTests } from '@playwright/test';
import { expect, test as base } from '../support/fixtures.ts';
import { test as lockout } from '../support/fixtures/lockout.ts';
import { HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { createSignedInUser, sendPasswordChange, sendProfileRead } from '../support/profile.ts';
import { buildPasswordOfLength, WEAK_PASSWORDS } from '../support/registration.ts';

// Sign-ins that fail count against the address every test of the suite shares: the guard resets them.
const test = mergeTests(base, lockout);

const PASSWORD_RULE = PRODUCT_CONFIG.accounts.password;

test('B-07 AC-4: the right current password sets the new one, answered 204 @BKG-AUTH-003', async ({
  api,
  made,
}) => {
  const owner = await createSignedInUser(api, made, AccountRole.Customer);
  const password = generateStrongPassword();

  const response = await sendPasswordChange(api, owner.token, {
    currentPassword: owner.user.password,
    password,
  });

  expect(response.status()).toBe(HttpStatus.NoContent);
  expect((await signIn(api, owner.user.email, password)).user.id).toBe(owner.user.id);
});

test('B-07 AC-4: after a change the former password no longer signs in', async ({ api, made }) => {
  const owner = await createSignedInUser(api, made, AccountRole.Customer);
  const response = await sendPasswordChange(api, owner.token, {
    currentPassword: owner.user.password,
    password: generateStrongPassword(),
  });
  expect(response.status()).toBe(HttpStatus.NoContent);

  expect((await sendSignIn(api, owner.user.email, owner.user.password)).status()).toBe(
    HttpStatus.Unauthorized
  );
});

for (const role of [AccountRole.Receptionist, AccountRole.Admin]) {
  test(`B-07 AC-4: a ${role} changes the own password`, async ({ api, made }) => {
    const owner = await createSignedInUser(api, made, role);
    const password = generateStrongPassword();

    const response = await sendPasswordChange(api, owner.token, {
      currentPassword: owner.user.password,
      password,
    });

    expect(response.status()).toBe(HttpStatus.NoContent);
    expect((await signIn(api, owner.user.email, password)).user.role).toBe(role);
  });
}

interface OtherSessionRow {
  name: string;
  send: (api: APIRequestContext, session: Session) => Promise<APIResponse>;
}

const OTHER_SESSION_ROWS: OtherSessionRow[] = [
  { name: 'access token', send: (api, session) => sendProfileRead(api, session.accessToken) },
  { name: 'refresh token', send: (api, session) => sendRefresh(api, session.refreshToken) },
];

for (const row of OTHER_SESSION_ROWS) {
  test(`B-07 AC-4: a change ends the ${row.name} of another session of the account`, async ({
    api,
    made,
  }) => {
    const owner = await createSignedInUser(api, made, AccountRole.Customer);
    const other = await signIn(api, owner.user.email, owner.user.password);
    expect((await row.send(api, other)).status()).toBe(HttpStatus.Ok);

    const response = await sendPasswordChange(api, owner.token, {
      currentPassword: owner.user.password,
      password: generateStrongPassword(),
    });

    expect(response.status()).toBe(HttpStatus.NoContent);
    expect((await row.send(api, other)).status()).toBe(HttpStatus.Unauthorized);
  });
}

test('B-07 AC-4: the session that changed the password stays signed in', async ({ api, made }) => {
  const owner = await createSignedInUser(api, made, AccountRole.Customer);
  await signIn(api, owner.user.email, owner.user.password);

  const response = await sendPasswordChange(api, owner.token, {
    currentPassword: owner.user.password,
    password: generateStrongPassword(),
  });

  expect(response.status()).toBe(HttpStatus.NoContent);
  expect((await sendProfileRead(api, owner.token)).status()).toBe(HttpStatus.Ok);
});

test('B-07 AC-4: a wrong current password is answered 422 with the field currentPassword', async ({
  api,
  made,
}) => {
  const owner = await createSignedInUser(api, made, AccountRole.Customer);
  const password = generateStrongPassword();

  const response = await sendPasswordChange(api, owner.token, {
    currentPassword: generateStrongPassword(),
    password,
  });

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toEqual(['currentPassword']);
});

test('B-07 AC-4: with a wrong current password the password stays as it was', async ({
  api,
  made,
}) => {
  const owner = await createSignedInUser(api, made, AccountRole.Customer);
  const password = generateStrongPassword();
  const refused = await sendPasswordChange(api, owner.token, {
    currentPassword: password,
    password,
  });
  expect(refused.status()).toBe(HttpStatus.Unprocessable);

  expect((await sendSignIn(api, owner.user.email, owner.user.password)).status()).toBe(
    HttpStatus.Ok
  );
  expect((await sendSignIn(api, owner.user.email, password)).status()).toBe(
    HttpStatus.Unauthorized
  );
});

for (const row of WEAK_PASSWORDS) {
  test(`B-07 AC-4: a new password that ${row.name} is answered 422 with the field password @BKG-AUTH-003`, async ({
    api,
    made,
  }) => {
    const owner = await createSignedInUser(api, made, AccountRole.Customer);
    const password = row.build();

    const response = await sendPasswordChange(api, owner.token, {
      currentPassword: owner.user.password,
      password,
    });

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(response))).toEqual(['password']);
    expect((await sendSignIn(api, owner.user.email, owner.user.password)).status()).toBe(
      HttpStatus.Ok
    );
  });
}

for (const length of [PASSWORD_RULE.minLength, PASSWORD_RULE.maxLength]) {
  test(`B-07 AC-4: a new password of ${length} characters is accepted @BKG-AUTH-003`, async ({
    api,
    made,
  }) => {
    const owner = await createSignedInUser(api, made, AccountRole.Customer);
    const password = buildPasswordOfLength(length);
    expect(password).toHaveLength(length);

    const response = await sendPasswordChange(api, owner.token, {
      currentPassword: owner.user.password,
      password,
    });

    expect(response.status()).toBe(HttpStatus.NoContent);
    expect((await sendSignIn(api, owner.user.email, password)).status()).toBe(HttpStatus.Ok);
  });
}

test('B-07 AC-4: a body without the current password is answered 422 naming currentPassword', async ({
  api,
  made,
}) => {
  const owner = await createSignedInUser(api, made, AccountRole.Customer);

  const response = await sendPasswordChange(api, owner.token, {
    password: generateStrongPassword(),
  });

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toContain('currentPassword');
});

test('B-07 AC-4: a change touches the own account only @BKG-AUTH-001', async ({ api, made }) => {
  const actor = await createSignedInUser(api, made, AccountRole.Customer);
  const other = await createSignedInUser(api, made, AccountRole.Customer);

  const response = await sendPasswordChange(api, actor.token, {
    currentPassword: actor.user.password,
    password: generateStrongPassword(),
  });

  expect(response.status()).toBe(HttpStatus.NoContent);
  expect((await sendSignIn(api, other.user.email, other.user.password)).status()).toBe(
    HttpStatus.Ok
  );
  expect((await sendProfileRead(api, other.token)).status()).toBe(HttpStatus.Ok);
});

test('B-07 AC-4: PUT /me/password without a session is answered 401', async ({ api }) => {
  const response = await sendPasswordChange(api, undefined, {
    currentPassword: generateStrongPassword(),
    password: generateStrongPassword(),
  });

  expect(response.status()).toBe(HttpStatus.Unauthorized);
  expect((await readProblem(response)).status).toBe(HttpStatus.Unauthorized);
});
