import { AccountRole, createTestUser, generateEmail } from '../support/accounts.ts';
import { expect, test } from '../support/fixtures.ts';
import { hasStatus, HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import {
  buildEmailAtLength,
  INVALID_PERSON_NAMES,
  LONGEST_EMAIL,
  MALFORMED_EMAILS,
  VALID_PERSON_NAMES,
  buildPasswordOfLength,
  buildRegistration,
  confirmRegistration,
  listCodeEmails,
  registerCustomer,
  REGISTRATION_CODE_KIND,
  sendRegistration,
  WEAK_PASSWORDS,
} from '../support/registration.ts';
import type { RegistrationBody } from '../support/registration.ts';

const CODE_DIGITS = PRODUCT_CONFIG.accounts.confirmationCodeDigits;
const PASSWORD = PRODUCT_CONFIG.accounts.password;
const CONCURRENT_REGISTRATIONS = 3;

test('B-04 AC-1: a registration is created and a code of the configured digits is sent to the e-mail', async ({
  api,
}) => {
  const body = buildRegistration();

  const response = await sendRegistration(api, body);

  expect(response.status()).toBe(HttpStatus.Created);
  expect(((await response.json()) as { email: string }).email).toBe(body.email);
  const emails = await listCodeEmails(api, body.email);
  expect(emails).toHaveLength(1);
  expect(emails[0]).toMatchObject({ to: body.email, kind: REGISTRATION_CODE_KIND });
  expect(emails[0]?.code).toMatch(new RegExp(`^\\d{${CODE_DIGITS}}$`));
});

test('B-04 AC-1: a body with a role is answered 422 naming the role and no code is sent', async ({
  api,
}) => {
  const body = { ...buildRegistration(), role: AccountRole.Admin };

  const response = await sendRegistration(api, body);

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toContain('role');
  expect(await listCodeEmails(api, body.email)).toHaveLength(0);
});

for (const row of MALFORMED_EMAILS) {
  test(`B-04 AC-2: an e-mail that ${row.name} is answered 422 with the field email @BKG-AUTH-002`, async ({
    api,
  }) => {
    const response = await sendRegistration(api, buildRegistration({ email: row.email }));

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(response))).toEqual(['email']);
  });
}

test(`B-04 AC-2: an e-mail of exactly ${LONGEST_EMAIL} characters is accepted @BKG-AUTH-002`, async ({
  api,
}) => {
  const email = buildEmailAtLength(LONGEST_EMAIL);
  expect(email).toHaveLength(LONGEST_EMAIL);

  const response = await sendRegistration(api, buildRegistration({ email }));

  expect(response.status()).toBe(HttpStatus.Created);
  expect(((await response.json()) as { email: string }).email).toBe(email);
});

for (const row of WEAK_PASSWORDS) {
  test(`B-04 AC-2: a password that ${row.name} is answered 422 with the field password @BKG-AUTH-003`, async ({
    api,
  }) => {
    const body = buildRegistration({ password: row.build() });

    const response = await sendRegistration(api, body);

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(response))).toEqual(['password']);
    expect(await listCodeEmails(api, body.email)).toHaveLength(0);
  });
}

const ACCEPTED_PASSWORD_LENGTHS = [PASSWORD.minLength, PASSWORD.maxLength];

for (const length of ACCEPTED_PASSWORD_LENGTHS) {
  test(`B-04 AC-2: a password of exactly ${length} characters is accepted @BKG-AUTH-003`, async ({
    api,
  }) => {
    const body = buildRegistration({ password: buildPasswordOfLength(length) });
    expect(body.password).toHaveLength(length);

    const response = await sendRegistration(api, body);

    expect(response.status()).toBe(HttpStatus.Created);
    expect(await listCodeEmails(api, body.email)).toHaveLength(1);
  });
}

const NAME_FIELDS: (keyof RegistrationBody)[] = ['firstName', 'lastName'];

for (const field of NAME_FIELDS) {
  for (const row of INVALID_PERSON_NAMES) {
    test(`B-04 AC-2: a ${field} that ${row.name} is answered 422 with the field ${field}`, async ({
      api,
    }) => {
      const body = buildRegistration({ [field]: row.build() });

      const response = await sendRegistration(api, body);

      expect(response.status()).toBe(HttpStatus.Unprocessable);
      expect(new Set(listProblemFields(await readProblem(response)))).toEqual(new Set([field]));
      expect(await listCodeEmails(api, body.email)).toHaveLength(0);
    });
  }
}

for (const row of VALID_PERSON_NAMES) {
  test(`B-04 AC-2: a first and last name of ${row.name} are accepted`, async ({ api }) => {
    const body = buildRegistration({ firstName: row.build(), lastName: row.build() });

    const response = await sendRegistration(api, body);

    expect(response.status()).toBe(HttpStatus.Created);
    expect(await listCodeEmails(api, body.email)).toHaveLength(1);
  });
}

test('B-04 AC-3: an e-mail registered and not yet confirmed is answered 409 with the field email', async ({
  api,
}) => {
  const first = await registerCustomer(api);

  const response = await sendRegistration(api, buildRegistration({ email: first.email }));

  expect(response.status()).toBe(HttpStatus.Conflict);
  expect(listProblemFields(await readProblem(response))).toEqual(['email']);
  expect(await listCodeEmails(api, first.email)).toHaveLength(1);
});

test('B-04 AC-3: an e-mail of an existing account is answered 409 with the field email', async ({
  api,
  made,
}) => {
  const user = await createTestUser(api, made, { role: AccountRole.Customer });

  const response = await sendRegistration(api, buildRegistration({ email: user.email }));

  expect(response.status()).toBe(HttpStatus.Conflict);
  expect(listProblemFields(await readProblem(response))).toEqual(['email']);
});

test('B-04 AC-3: an e-mail of a confirmed registration is answered 409 with the field email', async ({
  api,
  made,
}) => {
  const first = await registerCustomer(api);
  await confirmRegistration(api, made, first);

  const response = await sendRegistration(api, buildRegistration({ email: first.email }));

  expect(response.status()).toBe(HttpStatus.Conflict);
  expect(listProblemFields(await readProblem(response))).toEqual(['email']);
});

test('B-04 AC-3: the same e-mail in another letter case is answered 409 with the field email', async ({
  api,
}) => {
  const first = await registerCustomer(api);
  const upper = first.email.toUpperCase();
  expect(upper).not.toBe(first.email);

  const response = await sendRegistration(api, buildRegistration({ email: upper }));

  expect(response.status()).toBe(HttpStatus.Conflict);
  expect(listProblemFields(await readProblem(response))).toEqual(['email']);
  expect(await listCodeEmails(api, upper)).toHaveLength(1);
});

test('B-04 AC-3: of concurrent registrations of one e-mail exactly one is accepted', async ({
  api,
}) => {
  test.setTimeout(30_000);
  const email = generateEmail();

  const responses = await Promise.all(
    Array.from({ length: CONCURRENT_REGISTRATIONS }, () =>
      sendRegistration(api, buildRegistration({ email }))
    )
  );

  const statuses = responses.map(response => response.status()).sort();
  expect(statuses).toEqual([
    HttpStatus.Created,
    ...Array<number>(CONCURRENT_REGISTRATIONS - 1).fill(HttpStatus.Conflict),
  ]);
  const refused = responses.filter(response => hasStatus(response, HttpStatus.Conflict));
  for (const response of refused)
    expect(listProblemFields(await readProblem(response))).toEqual(['email']);
  expect(await listCodeEmails(api, email)).toHaveLength(1);
});
