import {
  expect,
  type APIRequestContext,
  type Browser,
  type BrowserContext,
  type Page,
} from '@playwright/test';
import { AccountRole, readSession, type Made, type Session } from './accounts.ts';
import { createBrowserSession } from './browser-session.ts';
import type { BrowserDesk } from './desk.ts';
import { buildLetterToken } from './hotels.ts';
import type { Recipient } from './notifications.ts';
import { buildPhone } from './free-rooms.ts';
import { readBaseOrigin } from './network.ts';
import { createSignedInUser, type SignedInCustomer } from './profile.ts';

/** A customer with a phone and a last name of their own, who books in a hotel and is told about the answers. */
export interface DeskCustomer extends SignedInCustomer {
  firstName: string;
  lastName: string;
  phone: string;
  session: Session;
}

const GUEST_FIRST_NAME = 'Qa';

/** A new customer (test support, removed with the test's data) whose last name finds their card on the front desk. */
export async function createDeskCustomer(
  api: APIRequestContext,
  made: Made
): Promise<DeskCustomer> {
  const lastName = buildLetterToken();
  const phone = buildPhone();
  const { user, token } = await createSignedInUser(api, made, {
    role: AccountRole.Customer,
    firstName: GUEST_FIRST_NAME,
    lastName,
    phone,
  });
  return {
    user,
    accessToken: token,
    firstName: GUEST_FIRST_NAME,
    lastName,
    phone,
    session: readSession(user),
  };
}

/** A page of a browser context of its own (another person at the same time), signed in with the session. */
export async function openSignedInPage(
  browser: Browser,
  session: Session
): Promise<{ page: Page; context: BrowserContext }> {
  const context = await browser.newContext({ baseURL: readBaseOrigin() });
  const page = await context.newPage();
  await createBrowserSession(page, session);
  return { page, context };
}

/** A journey waits for the worker (a few seconds) and for the bell's poll (15 seconds): more than a test's usual time. */
export const JOURNEY_TEST_TIMEOUT_MS = 120_000;

/** What a page waits for a change another person made: the bell's poll and the worker with it. */
export const LIST_REFRESH_TIMEOUT_MS = 45_000;

const DOCUMENT_MARK = 'qaDocumentMark';

/** Marks the document the page holds now: a reload or a new navigation of the page would lose the mark. */
export async function markDocument(page: Page): Promise<void> {
  await page.evaluate(name => {
    (window as unknown as Record<string, boolean>)[name] = true;
  }, DOCUMENT_MARK);
}

/** The page still holds the document `markDocument` marked: it was not reloaded. */
export async function expectDocumentKept(page: Page): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate(
        name => (window as unknown as Record<string, boolean>)[name] === true,
        DOCUMENT_MARK
      )
    )
    .toBe(true);
}

/** The notification side of a receptionist: their token and the e-mail they are written to. */
export function readDeskRecipient(desk: BrowserDesk): Recipient {
  return { token: desk.token, email: desk.session.user.email };
}
