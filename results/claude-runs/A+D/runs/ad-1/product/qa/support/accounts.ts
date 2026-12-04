// Users of every role, made for one test and removed after it (QA-DATA-02, QA-DATA-07).
import { randomBytes, randomUUID } from 'node:crypto';
import type { APIRequestContext, APIResponse } from '@playwright/test';
import type { SessionBody } from './body.ts';
import type { Made } from './cleanup.ts';

/** The roles of the contract's `Role`. */
export enum Role {
  Customer = 'CUSTOMER',
  Receptionist = 'RECEPTIONIST',
  Admin = 'ADMIN',
}

/** The domain test support sweeps: every user a test makes has an e-mail of it. */
const TEST_DOMAIN = 'qa.example.com';
const PASSWORD_LETTERS = 6;

export interface TestAccount {
  readonly id: string;
  readonly email: string;
  readonly password: string;
  readonly token: string;
  readonly role: Role;
}

/** A fresh e-mail of the test domain. */
export function buildEmail(): string {
  return `qa-${randomUUID()}@${TEST_DOMAIN}`;
}

/** A password that meets the password rule: letters of both cases, a digit and a sign. */
export function buildPassword(): string {
  return `Qa${randomBytes(PASSWORD_LETTERS).toString('hex').slice(0, PASSWORD_LETTERS)}7!`;
}

/** The body of a set-up request that must succeed; a failure throws with the answer (QA-API-01). */
export async function readSuccess<T>(response: APIResponse, what: string): Promise<T> {
  if (!response.ok()) throw new Error(`${what}: ${response.status()} ${await response.text()}`);
  return (await response.json()) as T;
}

/** Signs in through the one sign-in operation, as every role does. */
async function signIn(
  api: APIRequestContext,
  credentials: { email: string; password: string }
): Promise<SessionBody> {
  const response = await api.post('auth/login', { data: credentials });
  return readSuccess<SessionBody>(response, 'sign-in');
}

/** A user of a role made through test support, signed in. */
export async function createUser(
  api: APIRequestContext,
  made: Made,
  options: { role: Role; hotelId?: string; phone?: string }
): Promise<TestAccount> {
  const email = buildEmail();
  const password = buildPassword();
  const response = await api.post('test/users', {
    data: { email, password, firstName: 'Тест', lastName: 'Користувач', ...options },
  });
  const user = await readSuccess<{ id: string }>(response, 'test user');
  made.userIds.push(user.id);
  const session = await signIn(api, { email, password });
  return { id: user.id, email, password, token: session.accessToken, role: options.role };
}

/** What the registration form sends: names, an e-mail and a password with its confirmation. */
export function buildRegistration(
  password: string,
  email: string = buildEmail()
): {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  confirmPassword: string;
} {
  return { firstName: 'Олена', lastName: 'Тестова', email, password, confirmPassword: password };
}

/** A customer registered through the public registration, signed in. */
export async function registerCustomer(api: APIRequestContext, made: Made): Promise<TestAccount> {
  const email = buildEmail();
  const password = buildPassword();
  const response = await api.post('auth/register', { data: buildRegistration(password, email) });
  const session = await readSuccess<SessionBody>(response, 'registration');
  made.userIds.push(session.user.id);
  return { id: session.user.id, email, password, token: session.accessToken, role: Role.Customer };
}

/** The authorization header of an account's requests. */
export function buildAuthHeader(account: { token: string }): { authorization: string } {
  return { authorization: `Bearer ${account.token}` };
}

/** A receptionist of a hotel, made for the test and signed in. */
export async function createReceptionist(
  api: APIRequestContext,
  made: Made,
  hotelId: string
): Promise<TestAccount> {
  return createUser(api, made, { role: Role.Receptionist, hotelId });
}
