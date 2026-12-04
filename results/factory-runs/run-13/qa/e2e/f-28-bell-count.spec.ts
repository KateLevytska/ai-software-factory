import { expect, test } from '../support/fixtures/notified.ts';
import { createUnread, NotifiedRole, readViewer } from '../support/notification-events.ts';
import {
  listGaps,
  MORE_THAN_A_POLL_MS,
  NOTIFICATION_SETUP_TIMEOUT_MS,
  recordUnreadReads,
  setTabVisibility,
  TabVisibility,
  UNREAD_POLL_MS,
  UNREAD_POLL_TOLERANCE_MS,
} from '../support/notification-browser.ts';
import { NotificationsPage } from './notifications.page.ts';

const UNREAD_COUNT = 2;
const REAL_TIME_TEST_MS = 120_000;
const READS_WATCHED = 3;
const FIRST_READ_COUNT = 1;
const SHOWN_READ_TIMEOUT_MS = 5_000;

for (const role of [NotifiedRole.Customer, NotifiedRole.Receptionist]) {
  test(`F-28 AC-1: the bell of a ${role} shows the unread count @BKG-NTF-001`, async ({
    page,
    pair,
  }) => {
    test.setTimeout(NOTIFICATION_SETUP_TIMEOUT_MS);
    await createUnread(pair, role, UNREAD_COUNT);
    const bell = new NotificationsPage(page);
    await bell.openAs(readViewer(pair, role).session, '/');
    await expect(bell.locateBellWithCount(UNREAD_COUNT)).toBeVisible();
  });
}

test('F-28 AC-1: the bell reads the unread count every 15 seconds', async ({ page, pair }) => {
  test.setTimeout(REAL_TIME_TEST_MS);
  const reads = recordUnreadReads(page);
  const bell = new NotificationsPage(page);
  await bell.openAs(readViewer(pair, NotifiedRole.Customer).session, '/');
  await expect.poll(() => reads.length, { timeout: REAL_TIME_TEST_MS / 2 }).toBe(READS_WATCHED);
  for (const gap of listGaps(reads)) {
    expect(gap).toBeGreaterThan(UNREAD_POLL_MS - UNREAD_POLL_TOLERANCE_MS);
    expect(gap).toBeLessThan(UNREAD_POLL_MS + UNREAD_POLL_TOLERANCE_MS);
  }
});

test('F-28 AC-1: a bell shows the count of a notification that arrives while the page is open', async ({
  page,
  pair,
}) => {
  test.setTimeout(NOTIFICATION_SETUP_TIMEOUT_MS);
  const bell = new NotificationsPage(page);
  await bell.openAs(readViewer(pair, NotifiedRole.Customer).session, '/');
  await expect(bell.locateBellWithoutCount()).toBeVisible();
  await createUnread(pair, NotifiedRole.Customer, 1);
  await expect(bell.locateBellWithCount(1)).toBeVisible({ timeout: MORE_THAN_A_POLL_MS * 2 });
});

test('F-28 AC-1: a hidden tab sends no request for the count', async ({ page, pair }) => {
  await page.clock.install();
  const reads = recordUnreadReads(page);
  const bell = new NotificationsPage(page);
  await bell.openAs(readViewer(pair, NotifiedRole.Customer).session, '/');
  await expect.poll(() => reads.length).toBe(FIRST_READ_COUNT);
  await setTabVisibility(page, TabVisibility.Hidden);
  await page.clock.runFor(MORE_THAN_A_POLL_MS);
  await expect(bell.locateBellWithoutCount()).toBeVisible();
  expect(reads).toHaveLength(FIRST_READ_COUNT);
});

test('F-28 AC-1: the same page sends a request for the count within a poll when its tab is visible', async ({
  page,
  pair,
}) => {
  await page.clock.install();
  const reads = recordUnreadReads(page);
  const bell = new NotificationsPage(page);
  await bell.openAs(readViewer(pair, NotifiedRole.Customer).session, '/');
  await expect.poll(() => reads.length).toBe(FIRST_READ_COUNT);
  await page.clock.runFor(MORE_THAN_A_POLL_MS);
  await expect.poll(() => reads.length).toBeGreaterThan(FIRST_READ_COUNT);
});

test('F-28 AC-1: the bell reads the count again when the tab is shown', async ({ page, pair }) => {
  const reads = recordUnreadReads(page);
  const bell = new NotificationsPage(page);
  await bell.openAs(readViewer(pair, NotifiedRole.Customer).session, '/');
  await expect.poll(() => reads.length).toBe(FIRST_READ_COUNT);
  await setTabVisibility(page, TabVisibility.Hidden);
  await setTabVisibility(page, TabVisibility.Visible);
  await expect
    .poll(() => reads.length, { timeout: SHOWN_READ_TIMEOUT_MS })
    .toBeGreaterThan(FIRST_READ_COUNT);
});
