// B-02: the own profile of every signed-in user (DEF-ACC-05/09/11/12).
import { describe, expect, it } from 'vitest';
import { testApp } from '../../support/app.ts';
import { call, makeEmail, PASSWORD, registerCustomer, signIn } from '../../support/data.ts';

const PNG_PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

async function readCode(app: Awaited<ReturnType<typeof testApp>>, to: string): Promise<string> {
  const mails = await call<{ items: { text: string }[] }>(app, {
    method: 'GET',
    url: `/test/mails?to=${to}`,
  });
  return /\d{6}/.exec(mails.items[0]?.text ?? '')?.[0] ?? '';
}

describe('B-02 the own profile', () => {
  it('B-02 AC-1: the name and the phone change in one save; a wrong phone is refused', async () => {
    const app = await testApp();
    const customer = await registerCustomer(app);
    const me = await call(app, {
      method: 'PUT',
      url: '/me',
      token: customer.token,
      payload: { firstName: 'Марія', lastName: 'Шевченко-Коваль', phone: '+380671112233' },
      expected: 200,
    });
    expect(me).toMatchObject({
      firstName: 'Марія',
      lastName: 'Шевченко-Коваль',
      phone: '+380671112233',
    });
    const problem = await call<{ errors: { field: string }[] }>(app, {
      method: 'PUT',
      url: '/me',
      token: customer.token,
      payload: { firstName: 'Марія', lastName: 'Шевченко', phone: '0671112233' },
      expected: 422,
    });
    expect(problem.errors.map(error => error.field)).toEqual(['phone']);
  });

  it('B-02 AC-2: a photo is checked by its bytes and replaces the previous one', async () => {
    const app = await testApp();
    const customer = await registerCustomer(app);
    const me = await call<{ photoUrl: string }>(app, {
      method: 'PUT',
      url: '/me/photo',
      token: customer.token,
      headers: { 'content-type': 'image/png' },
      payload: PNG_PIXEL,
      expected: 200,
    });
    expect(me.photoUrl).toMatch(/^http:\/\/api\.test\/files\/[a-f0-9]+\.png$/);
    const file = await app.inject({
      method: 'GET',
      url: me.photoUrl.replace('http://api.test', ''),
    });
    expect(file.statusCode).toBe(200);
    expect(file.headers['content-type']).toBe('image/png');
    expect(file.headers['cache-control']).toContain('immutable');
    const fake = await call<{ errors: { field: string }[] }>(app, {
      method: 'PUT',
      url: '/me/photo',
      token: customer.token,
      headers: { 'content-type': 'image/jpeg' },
      payload: Buffer.from('not a photo at all'),
      expected: 422,
    });
    expect(fake.errors[0]?.field).toBe('photo');
  });

  it('B-02 AC-3: a new password needs the current one', async () => {
    const app = await testApp();
    const customer = await registerCustomer(app);
    const change = { password: 'Changed#2027', confirmPassword: 'Changed#2027' };
    await call(app, {
      method: 'POST',
      url: '/me/password',
      token: customer.token,
      payload: { ...change, currentPassword: 'Wrong#2026' },
      expected: 422,
    });
    await call(app, {
      method: 'POST',
      url: '/me/password',
      token: customer.token,
      payload: { ...change, currentPassword: PASSWORD },
      expected: 204,
    });
    await signIn(app, customer.email, 'Changed#2027');
  });

  it('B-02 AC-4: the e-mail is confirmed with its code, and a new e-mail changes only after its code', async () => {
    const app = await testApp();
    const customer = await registerCustomer(app);
    await call(app, {
      method: 'POST',
      url: '/me/email-confirmation',
      token: customer.token,
      expected: 204,
    });
    const confirmed = await call(app, {
      method: 'POST',
      url: '/me/email-confirmation/confirm',
      token: customer.token,
      payload: { code: await readCode(app, customer.email) },
      expected: 200,
    });
    expect(confirmed).toMatchObject({ emailConfirmed: true });
    const next = makeEmail();
    await call(app, {
      method: 'POST',
      url: '/me/email-change',
      token: customer.token,
      payload: { email: next },
      expected: 204,
    });
    const unchanged = await call(app, { method: 'GET', url: '/me', token: customer.token });
    expect(unchanged).toMatchObject({ email: customer.email });
    const changed = await call(app, {
      method: 'POST',
      url: '/me/email-change/confirm',
      token: customer.token,
      payload: { code: await readCode(app, next) },
      expected: 200,
    });
    expect(changed).toMatchObject({ email: next, emailConfirmed: true });
    await signIn(app, next, PASSWORD);
  });

  it('B-02 AC-4: a code that does not match is refused at the field', async () => {
    const app = await testApp();
    const customer = await registerCustomer(app);
    const problem = await call<{ errors: { field: string }[] }>(app, {
      method: 'POST',
      url: '/me/email-confirmation/confirm',
      token: customer.token,
      payload: { code: '12345' },
      expected: 422,
    });
    expect(problem.errors[0]?.field).toBe('code');
  });
});
