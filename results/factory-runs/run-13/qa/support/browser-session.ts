import type { APIRequestContext, Page } from '@playwright/test';
import {
  createTestUser,
  readSession,
  type AccountRole,
  type Made,
  type Session,
} from './accounts.ts';

/** Where the web app keeps the session of the signed-in user (DEF-SEC-03: `localStorage`). */
const SESSION_STORAGE_KEY = 'ht.session';

/**
 * Puts a session of the API into the browser as a signed-in visit would have left it. The sign-in
 * page is a later task (F-14), so until then this is the only way into a session. Opens the app's
 * origin first: `localStorage` belongs to it.
 */
export async function createBrowserSession(page: Page, session: Session): Promise<void> {
  await page.goto('/');
  await page.evaluate(({ key, value }) => localStorage.setItem(key, value), {
    key: SESSION_STORAGE_KEY,
    value: JSON.stringify(session),
  });
}

/** The session the web app keeps now, or null when it keeps none. */
export async function readStoredSession(page: Page): Promise<Session | null> {
  const stored = await page.evaluate(key => localStorage.getItem(key), SESSION_STORAGE_KEY);
  return stored === null ? null : (JSON.parse(stored) as Session);
}

/**
 * Creates a user of the role through test support and puts their session into the browser, with
 * `expiresAt` changed (a near one, say). Returns the session as stored.
 */
export async function createBrowserUserSession(
  visit: { page: Page; api: APIRequestContext; made: Made },
  role: AccountRole,
  expiresAt?: string
): Promise<Session> {
  const created = readSession(await createTestUser(visit.api, visit.made, { role }));
  const session: Session = { ...created, expiresAt: expiresAt ?? created.expiresAt };
  await createBrowserSession(visit.page, session);
  return session;
}

/** Registers the user the browser is signed in as for the cleanup after the test; throws when there is no session. */
export async function keepSignedInUser(page: Page, made: Made): Promise<Session> {
  const session = await readStoredSession(page);
  if (!session) throw new Error('the browser holds no session to clean up');
  made.userIds.push(session.user.id);
  return session;
}
