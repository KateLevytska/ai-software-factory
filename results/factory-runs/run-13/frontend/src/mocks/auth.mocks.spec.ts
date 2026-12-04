import { describe, it, expect } from 'vitest';
import { Role, type Problem, type Session } from '@shared/api/generated/api-models';
import { AuthMocks } from './auth.mocks';

const OK = 200;
const NO_CONTENT = 204;
const UNAUTHORIZED = 401;

describe('AuthMocks', () => {
  const signIn = (email: string) => AuthMocks['POST /auth/sign-in']!({ body: { email } });

  it('F-02 AC-3: signs a customer, a receptionist and an admin in by their e-mail', () => {
    const roles = ['olena@mail.com', 'reception@mail.com', 'admin@mail.com'].map(
      email => (signIn(email).body as Session).user.role
    );
    expect(roles).toEqual([Role.Customer, Role.Receptionist, Role.Admin]);
    expect(signIn('olena@mail.com').status).toBe(OK);
  });

  it('F-02 AC-3: refuses the e-mail made for the error state with 401', () => {
    expect(signIn('wrong@example.com').status).toBe(UNAUTHORIZED);
  });

  it('F-14 AC-3: answers the e-mail of the error state with the attempts left, and the locked one with the seconds to wait', () => {
    expect(signIn('wrong@example.com').headers).toEqual({ 'X-Sign-In-Attempts-Left': '2' });
    const locked = signIn('locked@example.com');
    expect(locked.status).toBe(429);
    expect(locked.headers).toEqual({ 'Retry-After': '600' });
  });

  it('F-02 AC-3: refreshes a session of the same user with new tokens', () => {
    const first = signIn('reception@mail.com').body as Session;
    const answer = AuthMocks['POST /auth/refresh']!({ body: { refreshToken: first.refreshToken } });
    const next = answer.body as Session;
    expect(answer.status).toBe(OK);
    expect(next.user.role).toBe(Role.Receptionist);
    expect(next.user.email).toBe('reception@mail.com');
  });

  it('F-02 AC-3: refuses a refresh token it never issued with 401, and ends a session with 204', () => {
    expect(AuthMocks['POST /auth/refresh']!({ body: { refreshToken: 'stranger' } }).status).toBe(
      UNAUTHORIZED
    );
    expect(AuthMocks['POST /auth/sign-out']!({ body: null }).status).toBe(NO_CONTENT);
  });

  it('F-16 AC-5: refuses the e-mail made for the code step of the sign-in with 403', () => {
    expect(signIn('unconfirmed@example.com').status).toBe(403);
  });

  it('F-16 AC-1: registers an e-mail with 201 and refuses the registered one with 409 at the e-mail', () => {
    const register = AuthMocks['POST /auth/registrations']!;
    expect(register({ body: { email: 'olena@mail.com' } })).toEqual({
      status: 201,
      body: { email: 'olena@mail.com' },
    });
    const taken = register({ body: { email: 'taken@example.com' } });
    expect(taken.status).toBe(409);
    expect((taken.body as Problem).errors?.[0].field).toBe('email');
  });

  it('F-16 AC-4: confirms the e-mail with a code and signs a customer in; refuses the code made for the error state at `code`', () => {
    const confirm = AuthMocks['POST /auth/registrations/confirm']!;
    const signedIn = confirm({ body: { email: 'olena@mail.com', code: '123456' } });
    expect(signedIn.status).toBe(OK);
    expect((signedIn.body as Session).user.role).toBe(Role.Customer);
    const refused = confirm({ body: { email: 'olena@mail.com', code: '000000' } });
    expect(refused.status).toBe(422);
    expect((refused.body as Problem).errors?.[0].field).toBe('code');
    expect(AuthMocks['POST /auth/registrations/code']!({ body: {} }).status).toBe(NO_CONTENT);
  });

  it('F-18 AC-1: accepts an invitation and signs the invited role in by the e-mail; refuses the code made for the error state at `code`', () => {
    const accept = AuthMocks['POST /auth/invitations/accept']!;
    const signedIn = accept({ body: { email: 'reception@mail.com', code: '123456' } });
    expect(signedIn.status).toBe(OK);
    expect((signedIn.body as Session).user.role).toBe(Role.Receptionist);
    const refused = accept({ body: { email: 'reception@mail.com', code: '000000' } });
    expect(refused.status).toBe(422);
    expect((refused.body as Problem).errors?.[0].field).toBe('code');
    expect(AuthMocks['POST /auth/invitations/code']!({ body: {} }).status).toBe(NO_CONTENT);
  });
});
