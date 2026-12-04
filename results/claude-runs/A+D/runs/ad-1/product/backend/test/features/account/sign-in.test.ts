// B-01: one sign-in for every role, registration, sessions and the lockout (BKG-AUTH-002/003, DEF-SEC-*).
import { describe, expect, it } from 'vitest';
import { Role } from '../../../src/core/security.ts';
import { testApp } from '../../support/app.ts';
import {
  call,
  createStaff,
  makeEmail,
  PASSWORD,
  registerCustomer,
  signIn,
} from '../../support/data.ts';

const REGISTRATION = {
  firstName: 'Олена',
  lastName: "О'Коннор",
  password: PASSWORD,
  confirmPassword: PASSWORD,
};

describe('B-01 accounts and sessions', () => {
  it('B-01 AC-1: registration opens a customer session and sends a code to confirm the e-mail', async () => {
    const app = await testApp();
    const email = makeEmail();
    const session = await call<{
      accessToken: string;
      refreshToken: string;
      user: Record<string, unknown>;
    }>(app, {
      method: 'POST',
      url: '/auth/register',
      payload: { ...REGISTRATION, email: email.toUpperCase() },
      expected: 201,
    });
    expect(session.user).toMatchObject({
      email,
      role: 'CUSTOMER',
      emailConfirmed: false,
      status: 'ACTIVE',
    });
    expect(session.accessToken).toBeTruthy();
    const mails = await call<{ items: { text: string }[] }>(app, {
      method: 'GET',
      url: `/test/mails?to=${email}`,
    });
    expect(mails.items[0]?.text).toMatch(/\d{6}/);
  });

  it('B-01 AC-1: an e-mail that has an account is refused', async () => {
    const app = await testApp();
    const customer = await registerCustomer(app);
    await call(app, {
      method: 'POST',
      url: '/auth/register',
      payload: { ...REGISTRATION, email: customer.email },
      expected: 409,
    });
  });

  it('B-01 AC-1: the confirmation must match the password', async () => {
    const app = await testApp();
    const problem = await call<{ errors: { field: string }[] }>(app, {
      method: 'POST',
      url: '/auth/register',
      payload: { ...REGISTRATION, email: makeEmail(), confirmPassword: 'Other#2026' },
      expected: 422,
    });
    expect(problem.errors[0]?.field).toBe('confirmPassword');
  });

  it.each(['guest@hotel', 'guest hotel.ua', 'guest@hotel.u'])(
    'B-01 AC-2: a malformed e-mail %s is refused at the field on registration and sign-in @BKG-AUTH-002',
    async email => {
      const app = await testApp();
      for (const [url, payload] of [
        ['/auth/register', { ...REGISTRATION, email }],
        ['/auth/login', { email, password: PASSWORD }],
      ] as const) {
        const problem = await call<{ errors: { field: string }[] }>(app, {
          method: 'POST',
          url,
          payload,
          expected: 422,
        });
        expect(problem.errors[0]?.field).toBe('email');
      }
    }
  );

  it.each([
    'password1',
    '12345678',
    'Short#1',
    'Toolongpassword#12',
    'NoDigits#here',
    'Пароль#2026a',
  ])('B-01 AC-3: a weak password %s is refused at the field @BKG-AUTH-003', async password => {
    const app = await testApp();
    const problem = await call<{ errors: { field: string }[] }>(app, {
      method: 'POST',
      url: '/auth/register',
      payload: { ...REGISTRATION, email: makeEmail(), password, confirmPassword: password },
      expected: 422,
    });
    expect(problem.errors[0]?.field).toBe('password');
  });

  it('B-01 AC-4: every role signs in on one operation and gets its role from the account', async () => {
    const app = await testApp();
    const admin = await createStaff(app, Role.Admin);
    const me = await call<{ role: string }>(app, {
      method: 'GET',
      url: '/me',
      token: admin.token,
      expected: 200,
    });
    expect(me.role).toBe('ADMIN');
    const withRole = await call(app, {
      method: 'POST',
      url: '/auth/login',
      payload: { email: admin.email, password: PASSWORD, role: 'CUSTOMER', portal: 'customer' },
      expected: 200,
    });
    expect(withRole).toMatchObject({ user: { role: 'ADMIN' } });
  });

  it('B-01 AC-5: a wrong password answers 401 with the attempts left, the fifth locks the address @DEF-SEC-01', async () => {
    const app = await testApp();
    await call(app, { method: 'DELETE', url: '/test/sign-in-lockouts', expected: 204 });
    const customer = await registerCustomer(app);
    const attempt = {
      method: 'POST' as const,
      url: '/auth/login',
      payload: { email: customer.email, password: 'Wrong#2026' },
    };
    const first = await call<{ detail: string }>(app, { ...attempt, expected: 401 });
    expect(first.detail).toContain('4');
    for (let i = 0; i < 4; i++) await call(app, { ...attempt });
    await call(app, {
      ...attempt,
      payload: { email: customer.email, password: PASSWORD },
      expected: 429,
    });
    await call(app, { method: 'DELETE', url: '/test/sign-in-lockouts', expected: 204 });
    await signIn(app, customer.email);
  });

  it('B-01 AC-5: parallel failures from one address are all counted @DEF-SEC-01', async () => {
    const app = await testApp();
    await call(app, { method: 'DELETE', url: '/test/sign-in-lockouts', expected: 204 });
    const payload = { email: makeEmail(), password: 'Wrong#2026' };
    const answers = await Promise.all(
      Array.from({ length: 5 }, () => app.inject({ method: 'POST', url: '/auth/login', payload }))
    );
    expect(answers.every(answer => answer.statusCode === 401)).toBe(true);
    await call(app, { method: 'POST', url: '/auth/login', payload, expected: 429 });
    await call(app, { method: 'DELETE', url: '/test/sign-in-lockouts', expected: 204 });
  });

  it('B-01 AC-6: a refresh token gives a new session once; signing out ends the session', async () => {
    const app = await testApp();
    const customer = await registerCustomer(app);
    const session = await call<{ accessToken: string; refreshToken: string }>(app, {
      method: 'POST',
      url: '/auth/login',
      payload: { email: customer.email, password: PASSWORD },
      expected: 200,
    });
    const renewed = await call<{ accessToken: string }>(app, {
      method: 'POST',
      url: '/auth/refresh',
      payload: { refreshToken: session.refreshToken },
      expected: 200,
    });
    await call(app, {
      method: 'POST',
      url: '/auth/refresh',
      payload: { refreshToken: session.refreshToken },
      expected: 401,
    });
    await call(app, {
      method: 'POST',
      url: '/auth/logout',
      token: renewed.accessToken,
      expected: 204,
    });
    await call(app, { method: 'GET', url: '/me', token: renewed.accessToken, expected: 401 });
    await call(app, { method: 'GET', url: '/me', token: 'forged.token', expected: 401 });
  });

  it('B-01 AC-7: a forgotten password is reset with the code from the e-mail', async () => {
    const app = await testApp();
    const customer = await registerCustomer(app);
    await call(app, {
      method: 'POST',
      url: '/auth/password-reset',
      payload: { email: customer.email },
      expected: 204,
    });
    await call(app, {
      method: 'POST',
      url: '/auth/password-reset',
      payload: { email: makeEmail() },
      expected: 204,
    });
    const mails = await call<{ items: { text: string }[] }>(app, {
      method: 'GET',
      url: `/test/mails?to=${customer.email}`,
    });
    const code = /\d{6}/.exec(mails.items[0]?.text ?? '')?.[0] ?? '';
    const reset = {
      email: customer.email,
      password: 'Newpass#2027',
      confirmPassword: 'Newpass#2027',
    };
    await call(app, {
      method: 'POST',
      url: '/auth/password-reset/confirm',
      payload: { ...reset, code: '000000' === code ? '111111' : '000000' },
      expected: 422,
    });
    await call(app, {
      method: 'POST',
      url: '/auth/password-reset/confirm',
      payload: { ...reset, code },
      expected: 204,
    });
    await call(app, { method: 'GET', url: '/me', token: customer.token, expected: 401 });
    await signIn(app, customer.email, 'Newpass#2027');
  });

  it('B-01 AC-8: an invited account cannot sign in before it sets its password', async () => {
    const app = await testApp();
    const admin = await createStaff(app, Role.Admin);
    const email = makeEmail();
    await call(app, {
      method: 'POST',
      url: '/admin/staff',
      token: admin.token,
      payload: { email, role: 'ADMIN' },
      expected: 201,
    });
    await call(app, {
      method: 'POST',
      url: '/auth/login',
      payload: { email, password: PASSWORD },
      expected: 401,
    });
    await call(app, { method: 'DELETE', url: '/test/sign-in-lockouts', expected: 204 });
  });
});
