import type { Page, Route } from '@playwright/test';
import { isApiUrl } from './network.ts';

/** The list of the bell and its count: the two operations the bell reads (contract). */
export const NOTIFICATIONS_PATH = '/notifications';
const UNREAD_PATH = '/notifications/unread';

/** Milliseconds the bell waits between its reads of the count (the owner's decision A-01: 15 seconds), and what a real wait may differ by. */
export const UNREAD_POLL_MS = 15_000;
export const UNREAD_POLL_TOLERANCE_MS = 2_000;

/** A span of the page's clock longer than one period of the bell's read: a poll that did not stop would have read within it. */
export const MORE_THAN_A_POLL_MS = UNREAD_POLL_MS + UNREAD_POLL_TOLERANCE_MS;

/** The time a test that makes several notifications through the API and the worker may take. */
export const NOTIFICATION_SETUP_TIMEOUT_MS = 90_000;

/** The moments, in milliseconds of the test's clock, at which the page asked for the unread count; grows while the page runs. */
export function recordUnreadReads(page: Page): number[] {
  const moments: number[] = [];
  page.on('request', request => {
    const url = new URL(request.url());
    if (isApiUrl(url) && url.pathname === UNREAD_PATH) moments.push(performance.now());
  });
  return moments;
}

/** The gaps between neighbouring moments. */
export function listGaps(moments: number[]): number[] {
  return moments.slice(1).map((moment, index) => moment - moments[index]!);
}

export enum TabVisibility {
  Hidden = 'hidden',
  Visible = 'visible',
}

/** Sets the tab hidden or visible as a browser does when another tab is brought forward: its `visibilityState` and a `visibilitychange`. */
export async function setTabVisibility(page: Page, state: TabVisibility): Promise<void> {
  const next = { hidden: state === TabVisibility.Hidden, state: String(state) };
  await page.evaluate(change => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => change.hidden });
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => change.state,
    });
    document.dispatchEvent(new Event('visibilitychange'));
  }, next);
}

/** What a held request is: the way to let it through. */
export interface HeldList {
  release: () => void;
}

/** Whether a request of the browser is the API's `GET /notifications` (the list, not the count). */
function isListUrl(url: URL): boolean {
  return isApiUrl(url) && url.pathname === NOTIFICATIONS_PATH;
}

/** Holds every browser request to the list until `release()`; the page shows its loading state meanwhile. */
export async function lockNotificationList(page: Page): Promise<HeldList> {
  let release: () => void = () => undefined;
  const gate = new Promise<void>(resolve => {
    release = resolve;
  });
  await page.route(isListUrl, async (route: Route) => {
    await gate;
    await route.continue();
  });
  return { release };
}

/** Answers every browser request to the list with a server error until `allowNotificationList` is called. */
export async function failNotificationList(page: Page): Promise<void> {
  await page.route(isListUrl, route =>
    route.fulfill({ status: 500, contentType: 'application/json', body: '{}' })
  );
}

/** Lets the list through again after `failNotificationList`. */
export async function allowNotificationList(page: Page): Promise<void> {
  await page.unroute(isListUrl);
}
