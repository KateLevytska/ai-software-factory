import { AccountRole } from '../support/accounts.ts';
import { expect, test } from '../support/fixtures.ts';
import { HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import {
  createSignedInUser,
  INVALID_PHONES,
  ProfileField,
  readProfile,
  readProfileBody,
  sendProfileUpdate,
} from '../support/profile.ts';
import { buildTextOfLength } from '../support/registration.ts';

const NAME_RULE = PRODUCT_CONFIG.accounts.personName;
const VALID: { firstName: string; lastName: string; phone: string } = {
  firstName: 'Olena',
  lastName: 'Kovalenko',
  phone: '+380501234567',
};

interface FieldRow {
  name: string;
  field: ProfileField;
  value: string;
}

const INVALID_FIELDS: FieldRow[] = [
  {
    name: `first name of ${NAME_RULE.minLength - 1} letter`,
    field: ProfileField.FirstName,
    value: buildTextOfLength(NAME_RULE.minLength - 1),
  },
  {
    name: `first name of ${NAME_RULE.maxLength + 1} letters`,
    field: ProfileField.FirstName,
    value: buildTextOfLength(NAME_RULE.maxLength + 1),
  },
  { name: 'first name with a digit', field: ProfileField.FirstName, value: 'Olena2' },
  { name: 'blank first name', field: ProfileField.FirstName, value: '   ' },
  {
    name: `last name of ${NAME_RULE.minLength - 1} letter`,
    field: ProfileField.LastName,
    value: buildTextOfLength(NAME_RULE.minLength - 1),
  },
  {
    name: `last name of ${NAME_RULE.maxLength + 1} letters`,
    field: ProfileField.LastName,
    value: buildTextOfLength(NAME_RULE.maxLength + 1),
  },
  { name: 'last name with a symbol', field: ProfileField.LastName, value: 'Kova@lenko' },
  { name: 'empty last name', field: ProfileField.LastName, value: '' },
  ...INVALID_PHONES.map(row => ({
    name: row.name,
    field: ProfileField.Phone,
    value: row.phone,
  })),
];

test('B-07 AC-2: PUT /me saves the names and the phone together and answers the profile @BKG-AUTH-001', async ({
  api,
  made,
}) => {
  const { user, token } = await createSignedInUser(api, made, AccountRole.Customer);

  const response = await sendProfileUpdate(api, token, VALID);

  expect(response.status()).toBe(HttpStatus.Ok);
  const saved = await readProfileBody(response);
  expect(saved).toMatchObject({ ...VALID, id: user.id, email: user.email });
  expect(await readProfile(api, token)).toMatchObject(VALID);
});

for (const role of [AccountRole.Receptionist, AccountRole.Admin]) {
  test(`B-07 AC-2: a ${role} saves the own profile`, async ({ api, made }) => {
    const { token } = await createSignedInUser(api, made, role);

    const response = await sendProfileUpdate(api, token, VALID);

    expect(response.status()).toBe(HttpStatus.Ok);
    expect(await readProfile(api, token)).toMatchObject({ ...VALID, role });
  });
}

test('B-07 AC-2: a name at the shortest and at the longest length is saved', async ({
  api,
  made,
}) => {
  const { token } = await createSignedInUser(api, made, AccountRole.Customer);
  const body = {
    firstName: buildTextOfLength(NAME_RULE.minLength),
    lastName: buildTextOfLength(NAME_RULE.maxLength),
    phone: VALID.phone,
  };

  const response = await sendProfileUpdate(api, token, body);

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(await readProfile(api, token)).toMatchObject(body);
});

test('B-07 AC-2: Cyrillic names with an apostrophe, a hyphen and a space are saved', async ({
  api,
  made,
}) => {
  const { token } = await createSignedInUser(api, made, AccountRole.Customer);
  const body = { firstName: 'Оксана-Марія', lastName: "Д'Арк Петренко", phone: VALID.phone };

  const response = await sendProfileUpdate(api, token, body);

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(await readProfile(api, token)).toMatchObject(body);
});

test('B-07 AC-2: a null phone is saved and clears the phone', async ({ api, made }) => {
  const { token } = await createSignedInUser(api, made, AccountRole.Customer);
  expect((await sendProfileUpdate(api, token, VALID)).status()).toBe(HttpStatus.Ok);

  const response = await sendProfileUpdate(api, token, { ...VALID, phone: null });

  expect(response.status()).toBe(HttpStatus.Ok);
  expect((await readProfileBody(response)).phone).toBeNull();
  expect((await readProfile(api, token)).phone).toBeNull();
});

for (const row of INVALID_FIELDS) {
  test(`B-07 AC-2: a ${row.name} is answered 422 naming ${row.field} and nothing is saved`, async ({
    api,
    made,
  }) => {
    const { token } = await createSignedInUser(api, made, AccountRole.Customer);
    const before = await readProfile(api, token);
    const body = {
      firstName: 'Taras',
      lastName: 'Shevchenko',
      phone: VALID.phone,
      [row.field]: row.value,
    };

    const response = await sendProfileUpdate(api, token, body);

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(response))).toContain(row.field);
    expect(await readProfile(api, token)).toEqual(before);
  });
}

test('B-07 AC-2: with a wrong first name the valid last name and phone are not saved either', async ({
  api,
  made,
}) => {
  const { token } = await createSignedInUser(api, made, AccountRole.Customer);
  const before = await readProfile(api, token);

  const response = await sendProfileUpdate(api, token, { ...VALID, firstName: 'X' });

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  const after = await readProfile(api, token);
  expect(after.lastName).toBe(before.lastName);
  expect(after.phone).toBe(before.phone);
});

test('B-07 AC-2: a wrong first name and a wrong phone are both named', async ({ api, made }) => {
  const { token } = await createSignedInUser(api, made, AccountRole.Customer);

  const response = await sendProfileUpdate(api, token, { ...VALID, firstName: 'X', phone: '123' });

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  const fields = listProblemFields(await readProblem(response));
  expect(fields).toContain('firstName');
  expect(fields).toContain('phone');
});

test('B-07 AC-2: a body without the last name is answered 422 naming lastName', async ({
  api,
  made,
}) => {
  const { token } = await createSignedInUser(api, made, AccountRole.Customer);

  const response = await sendProfileUpdate(api, token, { firstName: 'Olena', phone: VALID.phone });

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toContain('lastName');
});

test('B-07 AC-2: PUT /me cannot change the role @BKG-AUTH-001', async ({ api, made }) => {
  const { token } = await createSignedInUser(api, made, AccountRole.Customer);

  const response = await sendProfileUpdate(api, token, { ...VALID, role: AccountRole.Admin });

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect((await readProfile(api, token)).role).toBe(AccountRole.Customer);
});

test('B-07 AC-2: a save changes the own profile only @BKG-AUTH-001', async ({ api, made }) => {
  const actor = await createSignedInUser(api, made, AccountRole.Customer);
  const other = await createSignedInUser(api, made, AccountRole.Customer);
  const before = await readProfile(api, other.token);

  const response = await sendProfileUpdate(api, actor.token, VALID);

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(await readProfile(api, other.token)).toEqual(before);
});

test('B-07 AC-2: PUT /me without a session is answered 401', async ({ api }) => {
  const response = await sendProfileUpdate(api, undefined, VALID);

  expect(response.status()).toBe(HttpStatus.Unauthorized);
  expect((await readProblem(response)).status).toBe(HttpStatus.Unauthorized);
});
