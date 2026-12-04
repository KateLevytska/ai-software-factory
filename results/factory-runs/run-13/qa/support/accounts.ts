import { randomUUID } from 'node:crypto';
import type { APIRequestContext, APIResponse } from '@playwright/test';
import { buildBearer, hasStatus, HttpStatus } from './http.ts';

export enum AccountRole {
  Customer = 'CUSTOMER',
  Receptionist = 'RECEPTIONIST',
  Admin = 'ADMIN',
}

export enum AccountStatus {
  Invited = 'INVITED',
  Active = 'ACTIVE',
  Blocked = 'BLOCKED',
  Archived = 'ARCHIVED',
}

export interface SessionUser {
  id: string;
  role: AccountRole;
  firstName: string;
  lastName: string;
  email: string;
}

export interface Session {
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
  user: SessionUser;
}

export interface TestUser {
  id: string;
  email: string;
  password: string;
  session?: Session;
}

export interface TestUserOptions {
  role: AccountRole;
  status?: AccountStatus;
  email?: string;
  firstName?: string;
  lastName?: string;
  emailConfirmed?: boolean;
  phone?: string;
}

/** What a test registers for the cleanup after it (`made` fixture). */
export interface Made {
  userIds: string[];
  photoIds: string[];
  hotelIds: string[];
}

const SECRET_SUFFIX_LENGTH = 8;
const WEAK_PASSWORD_LENGTH = 10;

/** A fresh password of the right format that no account has: a registration's own, or a wrong one for sign-in. */
export function generateStrongPassword(): string {
  return `Wr#${randomUUID().slice(0, SECRET_SUFFIX_LENGTH)}A1`;
}

const TEST_EMAIL_DOMAIN = 'qa.example.com';

/** A new e-mail of the test domain, the one test support sweeps. */
export function generateEmail(): string {
  return `qa-${randomUUID()}@${TEST_EMAIL_DOMAIN}`;
}

/** The e-mail domain of test users. */
export function readTestEmailDomain(): string {
  return TEST_EMAIL_DOMAIN;
}

/** POST /test/users with any body, answered as it is: for a test that looks at the answer itself. */
export async function sendTestUserRequest(
  api: APIRequestContext,
  data: object
): Promise<APIResponse> {
  return api.post('test/users', { data });
}

/** Creates a user through test support (POST /test/users), checks it was created and registers it for the cleanup. */
export async function createTestUser(
  api: APIRequestContext,
  made: Made,
  options: TestUserOptions
): Promise<TestUser> {
  const response = await sendTestUserRequest(api, options);
  if (!hasStatus(response, HttpStatus.Created))
    throw new Error(`POST /test/users answered ${response.status()}: ${await response.text()}`);
  return readCreatedUser(response, made);
}

/** The session of a user that may sign in; throws when test support gave none. */
export function readSession(user: TestUser): Session {
  if (!user.session) throw new Error(`the test user ${user.email} has no session`);
  return user.session;
}

/** DELETE /test/sign-in-lockouts, answered as it is: for the test of the operation itself. */
export async function sendSignInLockoutReset(api: APIRequestContext): Promise<APIResponse> {
  return api.delete('test/sign-in-lockouts');
}

/** Forgets the failed sign-ins and the locks of every address, and checks it was done (setup and fixtures). */
export async function resetSignInLockouts(api: APIRequestContext): Promise<void> {
  const response = await sendSignInLockoutReset(api);
  if (!hasStatus(response, HttpStatus.NoContent))
    throw new Error(`DELETE /test/sign-in-lockouts answered ${response.status()}`);
}

/** Sends `count` sign-ins with a wrong password for an e-mail, one after another, and checks each is a 401. */
export async function failSignIns(
  api: APIRequestContext,
  email: string,
  count: number
): Promise<void> {
  for (let attempt = 0; attempt < count; attempt += 1) {
    const response = await api.post('auth/sign-in', {
      data: { email, password: generateStrongPassword() },
    });
    if (!hasStatus(response, HttpStatus.Unauthorized))
      throw new Error(`failed sign-in ${attempt + 1} of ${count} answered ${response.status()}`);
  }
}

/** POST /auth/sign-out with an access token, answered as it is: 204 while the session lives, 401 once it ended. */
export async function sendSignOut(
  api: APIRequestContext,
  accessToken: string
): Promise<APIResponse> {
  return api.post('auth/sign-out', { headers: buildBearer(accessToken) });
}

/** Ends a session (POST /auth/sign-out) and checks it was ended. */
export async function endSession(api: APIRequestContext, accessToken: string): Promise<void> {
  const response = await sendSignOut(api, accessToken);
  if (!hasStatus(response, HttpStatus.NoContent))
    throw new Error(`POST /auth/sign-out answered ${response.status()}`);
}

/** POST /auth/sign-in, answered as it is. */
export async function sendSignIn(
  api: APIRequestContext,
  email: string,
  password: string
): Promise<APIResponse> {
  return api.post('auth/sign-in', { data: { email, password } });
}

/** Signs in, checks it was accepted (200) and returns the new session. */
export async function signIn(
  api: APIRequestContext,
  email: string,
  password: string
): Promise<Session> {
  const response = await sendSignIn(api, email, password);
  if (!hasStatus(response, HttpStatus.Ok))
    throw new Error(`POST /auth/sign-in answered ${response.status()}: ${await response.text()}`);
  return (await response.json()) as Session;
}

/** POST /auth/refresh with a refresh token, answered as it is. */
export async function sendRefresh(
  api: APIRequestContext,
  refreshToken: string
): Promise<APIResponse> {
  return api.post('auth/refresh', { data: { refreshToken } });
}

/** An id no record has (a UUID nobody created). */
export function generateUnknownId(): string {
  return randomUUID();
}

/** A password of lowercase letters and digits only: it breaks the strength rule (no capital, no special character). */
export function generateWeakPassword(): string {
  return randomUUID().replaceAll('-', '').slice(0, WEAK_PASSWORD_LENGTH);
}

/** `local@domain` from its two parts, so that a test names the part that makes an address invalid. */
export function joinEmail(local: string, domain: string): string {
  return `${local}@${domain}`;
}

/** Reads the user a successful POST /test/users answered with and registers it for the cleanup. */
export async function readCreatedUser(response: APIResponse, made: Made): Promise<TestUser> {
  const user = (await response.json()) as TestUser;
  made.userIds.push(user.id);
  return user;
}
