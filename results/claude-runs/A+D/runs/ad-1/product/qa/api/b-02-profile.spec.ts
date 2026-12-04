import { readBody } from '../support/body.ts';
import { buildAuthHeader, buildPassword } from '../support/accounts.ts';
import { expect, test } from '../support/fixtures.ts';
import { listProblemFields } from '../support/problem.ts';

test('B-02 AC-1: the name and the phone change in one save', async ({ api, customer }) => {
  const response = await api.put('me', {
    headers: buildAuthHeader(customer),
    data: { firstName: 'Марія', lastName: 'Іваненко', phone: '+380501112233' },
  });
  expect(response.status()).toBe(200);
  expect(await readBody(response)).toMatchObject({
    firstName: 'Марія',
    lastName: 'Іваненко',
    phone: '+380501112233',
  });
});

test('B-02 AC-1: a phone of another format is refused at the field', async ({ api, customer }) => {
  const response = await api.put('me', {
    headers: buildAuthHeader(customer),
    data: { firstName: 'Марія', lastName: 'Іваненко', phone: '0501112233' },
  });
  expect(response.status()).toBe(422);
  expect(await listProblemFields(response)).toEqual(['phone']);
});

test('B-02 AC-3: a new password needs the current one', async ({ api, customer }) => {
  const password = buildPassword();
  const response = await api.post('me/password', {
    headers: buildAuthHeader(customer),
    data: { currentPassword: buildPassword(), password, confirmPassword: password },
  });
  expect(response.status()).toBe(422);
  expect(await listProblemFields(response)).toEqual(['currentPassword']);
});

test('B-02 AC-3: with the current password the new one signs in', async ({ api, customer }) => {
  const password = buildPassword();
  const response = await api.post('me/password', {
    headers: buildAuthHeader(customer),
    data: { currentPassword: customer.password, password, confirmPassword: password },
  });
  expect(response.status()).toBe(204);
  const signedIn = await api.post('auth/login', { data: { email: customer.email, password } });
  expect(signedIn.status()).toBe(200);
});
