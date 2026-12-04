// Test helpers: the real app on the test database with a fixed clock, and data
// created through the API so every test owns its rows (BE-TEST-05, BE-TEST-06).
import { randomInt, randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { onTestFinished } from 'vitest';
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import { buildApp } from '../../src/app.ts';
import { createFixedClock, type Clock } from '../../src/core/clock.ts';
import { loadConfig, testDatabaseUrl } from '../../src/core/config.ts';
import { createDb } from '../../src/core/db.ts';
import type { Problem } from '../../src/core/errors.ts';
import { createDiskStorage } from '../../src/core/file-storage.ts';
import { createMapLinks } from '../../src/core/map-links.ts';
import type { Role } from '../../src/core/security.ts';
import type { Session } from '../../src/core/session-schema.ts';

/** "Today" of every test unless it sets its own: stays below are relative to it. */
export const TODAY = '2027-03-01';

interface TestAppOptions {
  readonly today?: string;
  /** A clock of the test's own (see `createMovableClock`); it replaces the fixed one. */
  readonly clock?: Clock;
  /** The test routes are on unless a test turns them off. */
  readonly enableTestSupport?: boolean;
}

export async function testApp(options: TestAppOptions = {}): Promise<FastifyInstance> {
  const base = loadConfig({
    ...process.env,
    DATABASE_URL: testDatabaseUrl(),
    TOKEN_SECRET: 'test-secret',
  });
  const config = {
    ...base,
    enableTestSupport: options.enableTestSupport ?? true,
    logLevel: 'silent',
    maxAdvanceDays: 365,
    maxNights: 30,
  };
  const db = createDb(config.databaseUrl);
  const clock = options.clock ?? createFixedClock(options.today ?? TODAY);
  // Files of its own, like its rows: the folder goes with the test.
  const filesDir = await mkdtemp(join(tmpdir(), 'hotel-test-files-'));
  const app = await buildApp({
    config,
    db,
    clock,
    files: createDiskStorage(filesDir),
    // A test never uses the network: a short link leads where the test said (`POST /test/map-links`), else nowhere.
    mapLinks: createMapLinks(() => Promise.reject(new TypeError('fetch failed'))),
  });
  onTestFinished(async () => {
    await app.close();
    await db.destroy();
    await rm(filesDir, { recursive: true, force: true });
  });
  return app;
}

/** An address of its own: the sign-in lockout counts by it, so no test meets another's failures. */
export const createTestIp = (): string =>
  `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`;

/** What `POST /test/users` answers with. */
export interface CreatedUser {
  readonly id: string;
  readonly email: string;
  readonly password: string;
  readonly session?: Session;
}

/** A user of a role through the test support; the body says anything else (status, hotels, e-mail). */
export async function createUser(
  app: FastifyInstance,
  body: { role: Role } & Record<string, unknown>
): Promise<CreatedUser> {
  const response = await app.inject({ method: 'POST', url: '/test/users', payload: body });
  if (response.statusCode !== 201) throw new Error(`test user refused: ${response.body}`);
  return response.json<CreatedUser>();
}

/** A user who may sign in, with the session the test support opened for them. */
export async function createSignedInUser(
  app: FastifyInstance,
  role: Role
): Promise<CreatedUser & { readonly session: Session }> {
  const user = await createUser(app, { role });
  if (!user.session) throw new Error('an ACTIVE user with a confirmed e-mail gets a session');
  return { ...user, session: user.session };
}

export const bearer = (session: Pick<Session, 'accessToken'>): { authorization: string } => ({
  authorization: `Bearer ${session.accessToken}`,
});

export function signIn(
  app: FastifyInstance,
  credentials: { email: string; password: string },
  ip: string = createTestIp()
): Promise<LightMyRequestResponse> {
  return app.inject({
    method: 'POST',
    url: '/auth/sign-in',
    // Only the two fields: a user from `createUser` carries more, and the API refuses unknown properties.
    payload: { email: credentials.email, password: credentials.password },
    remoteAddress: ip,
  });
}

/** The body of an answer, as the contract's Session. */
export const readSession = (response: LightMyRequestResponse): Session => response.json<Session>();

/** The body of an error answer, as the contract's Problem. */
export const readProblem = (response: LightMyRequestResponse): Problem => response.json<Problem>();

/** The fields a 422 names, each once, sorted. */
export const readProblemFields = (response: LightMyRequestResponse): string[] =>
  [...new Set((readProblem(response).errors ?? []).map(error => error.field))].sort();

/** The e-mails of the contract's TestEmail that the stub mailer wrote to an address, newest first. */
export interface SentEmail {
  readonly to: string;
  readonly kind: string;
  readonly subject: string;
  readonly text: string;
  readonly code?: string;
}

export async function listSentEmails(app: FastifyInstance, to: string): Promise<SentEmail[]> {
  const response = await app.inject({ method: 'GET', url: '/test/emails', query: { to } });
  if (response.statusCode !== 200) throw new Error(`e-mails refused: ${response.body}`);
  return response.json<{ items: SentEmail[] }>().items;
}

/** The code of the newest e-mail to an address: what a person reads in their mail. */
export async function readLatestCode(app: FastifyInstance, to: string): Promise<string> {
  const [latest] = await listSentEmails(app, to);
  if (!latest?.code) throw new Error(`no e-mail with a code was sent to ${to}`);
  return latest.code;
}

/** A body of a valid registration with an e-mail of its own; the overrides break or change a field. */
export function buildRegistration(overrides: Record<string, unknown> = {}): {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
} & Record<string, unknown> {
  return {
    firstName: 'Olena',
    lastName: 'Koval',
    email: `qa-${randomUUID()}@qa.example.com`,
    password: 'Hotel#2026',
    ...overrides,
  };
}

export function postRegistration(
  app: FastifyInstance,
  body: Record<string, unknown>
): Promise<LightMyRequestResponse> {
  return app.inject({ method: 'POST', url: '/auth/registrations', payload: body });
}

export function confirmRegistration(
  app: FastifyInstance,
  email: string,
  code: string
): Promise<LightMyRequestResponse> {
  return app.inject({
    method: 'POST',
    url: '/auth/registrations/confirm',
    payload: { email, code },
  });
}

export function postRegistrationCodeRequest(
  app: FastifyInstance,
  email: string
): Promise<LightMyRequestResponse> {
  return app.inject({ method: 'POST', url: '/auth/registrations/code', payload: { email } });
}

/** A registered customer who has not confirmed the e-mail yet, with the code that was mailed. */
export async function registerCustomer(
  app: FastifyInstance,
  overrides: Record<string, unknown> = {}
): Promise<{ email: string; password: string; code: string }> {
  const body = buildRegistration(overrides);
  const response = await postRegistration(app, body);
  if (response.statusCode !== 201) throw new Error(`registration refused: ${response.body}`);
  return {
    email: body.email,
    password: body.password,
    code: await readLatestCode(app, body.email),
  };
}
