import { HttpStatusCode } from '@angular/common/http';
import { ProblemHeader } from '@core/errors/problem-header.enum';
import { Role, type Session } from '@shared/api/generated/api-models';
import {
  MockHandler,
  MockRecord,
  MockRequest,
  MockResponse,
  buildFieldProblem,
  buildProblem,
} from './mock-response.model';

const MINUTE_MS = 60_000;
/** How long a mocked access token lives. */
const ACCESS_TOKEN_MINUTES = 15;
/** The e-mail that the mocked sign-in refuses, to show the error state of the sign-in page. */
const WRONG_CREDENTIALS_EMAIL = 'wrong@example.com';
/** The e-mail that the mocked sign-in answers with the lock (429), to show its state. */
const LOCKED_EMAIL = 'locked@example.com';
/** The e-mail that the mocked sign-in refuses as not confirmed yet (403), to show the code step of the sign-in page. */
const UNCONFIRMED_EMAIL = 'unconfirmed@example.com';
/** The e-mail that the mocked registration refuses as already registered (409), to show its error state. */
const TAKEN_EMAIL = 'taken@example.com';
/** The code that the mocked confirmation refuses (422 at `code`), to show the wrong-code state. */
const WRONG_CODE = '000000';
/** The attempts the mocked 401 says are left, and the seconds the mocked 429 says to wait. */
const ATTEMPTS_LEFT = 2;
const LOCK_SECONDS = 600;
const REFRESH_PREFIX = 'mock-refresh-';

const NAMES: Record<Role, { firstName: string; lastName: string }> = {
  [Role.Customer]: { firstName: 'Олена', lastName: 'Коваль' },
  [Role.Receptionist]: { firstName: 'Андрій', lastName: 'Мельник' },
  [Role.Admin]: { firstName: 'Ірина', lastName: 'Шевченко' },
};

function buildSession(role: Role, email: string): Session {
  return {
    accessToken: `mock-access-${Date.now()}`,
    refreshToken: `${REFRESH_PREFIX}${role}-${email}`,
    expiresAt: new Date(Date.now() + ACCESS_TOKEN_MINUTES * MINUTE_MS).toISOString(),
    user: { id: `mock-${role.toLowerCase()}`, role, email, ...NAMES[role] },
  };
}

/** The role a mocked e-mail signs in as: `reception…` and `admin…` addresses, else a customer. */
function pickRole(email: string): Role {
  if (email.startsWith('reception')) return Role.Receptionist;
  return email.startsWith('admin') ? Role.Admin : Role.Customer;
}

const readText = (body: unknown, key: string): string =>
  typeof body === 'object' && body !== null
    ? String((body as Record<string, unknown>)[key] ?? '')
    : '';

const signIn: MockHandler = (request: MockRequest): MockResponse => {
  const email = readText(request.body, 'email');
  if (email === WRONG_CREDENTIALS_EMAIL)
    return {
      ...buildProblem(HttpStatusCode.Unauthorized, 'Unauthorized', 'Wrong e-mail or password.'),
      headers: { [ProblemHeader.AttemptsLeft]: String(ATTEMPTS_LEFT) },
    };
  if (email === LOCKED_EMAIL)
    return {
      ...buildProblem(HttpStatusCode.TooManyRequests, 'Too many requests', 'Sign-in is locked.'),
      headers: { [ProblemHeader.RetryAfter]: String(LOCK_SECONDS) },
    };
  if (email === UNCONFIRMED_EMAIL)
    return buildProblem(HttpStatusCode.Forbidden, 'Forbidden', 'The e-mail is not confirmed.');
  return { status: HttpStatusCode.Ok, body: buildSession(pickRole(email), email) };
};

const register: MockHandler = (request: MockRequest): MockResponse => {
  const email = readText(request.body, 'email');
  return email === TAKEN_EMAIL
    ? buildFieldProblem(HttpStatusCode.Conflict, 'Conflict', [
        { field: 'email', message: 'The e-mail has an account.' },
      ])
    : { status: HttpStatusCode.Created, body: { email } };
};

const confirmRegistration: MockHandler = (request: MockRequest): MockResponse =>
  readText(request.body, 'code') === WRONG_CODE
    ? buildFieldProblem(HttpStatusCode.UnprocessableEntity, 'Unprocessable', [
        { field: 'code', message: 'The code is wrong or has expired.' },
      ])
    : {
        status: HttpStatusCode.Ok,
        body: buildSession(Role.Customer, readText(request.body, 'email')),
      };

const acceptInvitation: MockHandler = (request: MockRequest): MockResponse =>
  readText(request.body, 'code') === WRONG_CODE
    ? buildFieldProblem(HttpStatusCode.UnprocessableEntity, 'Unprocessable', [
        { field: 'code', message: 'The code is wrong or has expired.' },
      ])
    : {
        status: HttpStatusCode.Ok,
        body: buildSession(
          pickRole(readText(request.body, 'email')),
          readText(request.body, 'email')
        ),
      };

const refresh: MockHandler = (request: MockRequest) => {
  const [role, ...email] = readText(request.body, 'refreshToken')
    .slice(REFRESH_PREFIX.length)
    .split('-');
  const known = Object.values(Role).find(value => value === role);
  return known
    ? { status: HttpStatusCode.Ok, body: buildSession(known, email.join('-')) }
    : buildProblem(HttpStatusCode.Unauthorized, 'Unauthorized', 'The session has ended.');
};

/** The mocks of the auth area: sign-in, refresh, sign-out (B-02), the registration with its code (B-04) and the invitation (B-24). */
export const AuthMocks: MockRecord = {
  'POST /auth/sign-in': signIn,
  'POST /auth/refresh': refresh,
  'POST /auth/sign-out': () => ({ status: HttpStatusCode.NoContent, body: null }),
  'POST /auth/registrations': register,
  'POST /auth/registrations/code': () => ({ status: HttpStatusCode.NoContent, body: null }),
  'POST /auth/registrations/confirm': confirmRegistration,
  'POST /auth/invitations/code': () => ({ status: HttpStatusCode.NoContent, body: null }),
  'POST /auth/invitations/accept': acceptInvitation,
};
