import { expect, test } from '../support/fixtures/notified.ts';
import { buildHotelStay } from '../support/bookings.ts';
import {
  ANNOUNCED_NIGHTS,
  announceToCustomer,
  NOTIFIED_LATER_FROM_TODAY,
  NOTIFIED_NIGHTS,
} from '../support/notifications.ts';
import { DESK_REJECTION_REASON } from '../support/desk.ts';
import {
  createNotification,
  EVENT_RECIPIENT,
  NotifiedEvent,
  NotifiedRole,
  readViewer,
} from '../support/notification-events.ts';
import {
  allowNotificationList,
  failNotificationList,
  lockNotificationList,
} from '../support/notification-browser.ts';
import {
  buildStayRange,
  FRESH_TIME_PATTERN,
  NOTIFICATIONS_PAGE_SIZE,
  NOTIFICATION_TEXT,
  NOTIFICATION_TITLES,
} from '../support/notification-texts.ts';
import { NotificationsPage } from './notifications.page.ts';

const LONG_TEST_MS = 120_000;
const NEWEST_FIRST_COUNT = 3;
const CONFIRMED_FROM_TODAY = 20;

interface TitleRow {
  event: NotifiedEvent;
  title: string;
}

const TITLE_ROWS: TitleRow[] = [
  { event: NotifiedEvent.Confirmed, title: NOTIFICATION_TITLES.confirmed },
  { event: NotifiedEvent.CallRequested, title: NOTIFICATION_TITLES.callRequested },
  { event: NotifiedEvent.Rejected, title: NOTIFICATION_TITLES.rejected },
  { event: NotifiedEvent.ChangedByDesk, title: NOTIFICATION_TITLES.changedByDesk },
  { event: NotifiedEvent.CancelledByDesk, title: NOTIFICATION_TITLES.cancelledByDesk },
  { event: NotifiedEvent.CreatedByDesk, title: NOTIFICATION_TITLES.createdByDesk },
  { event: NotifiedEvent.Created, title: NOTIFICATION_TITLES.created },
  { event: NotifiedEvent.ChangedByCustomer, title: NOTIFICATION_TITLES.changedByCustomer },
  { event: NotifiedEvent.CancelledByCustomer, title: NOTIFICATION_TITLES.cancelledByCustomer },
];

for (const row of TITLE_ROWS) {
  test(`F-28 AC-2: ${row.event} is listed as «${row.title}» with its hotel @BKG-NTF-001`, async ({
    page,
    pair,
  }) => {
    await createNotification(pair, row.event);
    const bell = new NotificationsPage(page);
    await bell.openAs(readViewer(pair, EVENT_RECIPIENT[row.event]).session, '/');
    await bell.openList();
    const listed = bell.locateRow(row.title).filter({ hasText: pair.desk.hotel.name });
    await expect(listed).toHaveCount(1);
  });
}

test('F-28 AC-2: a rejection shows its reason @BKG-NTF-001', async ({ page, pair }) => {
  await createNotification(pair, NotifiedEvent.Rejected);
  const bell = new NotificationsPage(page);
  await bell.openAs(readViewer(pair, NotifiedRole.Customer).session, '/');
  await bell.openList();
  const reason = `${NOTIFICATION_TEXT.reasonPrefix} ${DESK_REJECTION_REASON}`;
  await expect(
    bell.locateRow(NOTIFICATION_TITLES.rejected).filter({ hasText: reason })
  ).toHaveCount(1);
});

test('F-28 AC-2: a row shows its type, the hotel, the dates and its time', async ({
  page,
  pair,
}) => {
  await createNotification(pair, NotifiedEvent.Confirmed);
  const bell = new NotificationsPage(page);
  await bell.openAs(readViewer(pair, NotifiedRole.Customer).session, '/');
  await bell.openList();
  const row = bell.rows.first();
  const stay = buildHotelStay(pair.desk.hotel, CONFIRMED_FROM_TODAY, NOTIFIED_NIGHTS);
  await expect(row).toContainText(NOTIFICATION_TITLES.confirmed);
  await expect(row).toContainText(pair.desk.hotel.name);
  await expect(row).toContainText(buildStayRange(stay.checkIn, stay.checkOut));
  await expect(row).toContainText(FRESH_TIME_PATTERN);
});

test('F-28 AC-2: the newest notification is first', async ({ page, pair }) => {
  test.setTimeout(LONG_TEST_MS);
  // The first one made has the latest stay, so the order of the stays is the opposite of the order of the notifications.
  const days = Array.from(
    { length: NEWEST_FIRST_COUNT },
    (_, index) => NOTIFIED_LATER_FROM_TODAY + (NEWEST_FIRST_COUNT - 1 - index) * 2
  );
  await announceToCustomer(pair.api, {
    desk: pair.desk,
    customer: pair.customer,
    days,
    settle: true,
  });
  const bell = new NotificationsPage(page);
  await bell.openAs(readViewer(pair, NotifiedRole.Customer).session, '/');
  await bell.openList();
  await expect(bell.rows).toHaveCount(NEWEST_FIRST_COUNT);
  for (const [index, day] of [...days].reverse().entries()) {
    const stay = buildHotelStay(pair.desk.hotel, day, ANNOUNCED_NIGHTS);
    await expect(bell.rows.nth(index)).toContainText(buildStayRange(stay.checkIn, stay.checkOut));
  }
});

test('F-28 AC-2: a page holds the configured number of notifications and «Більше» reads the next', async ({
  page,
  pair,
}) => {
  test.setTimeout(LONG_TEST_MS);
  const days = Array.from(
    { length: NOTIFICATIONS_PAGE_SIZE + 1 },
    (_, index) => NOTIFIED_LATER_FROM_TODAY + index
  );
  await announceToCustomer(pair.api, {
    desk: pair.desk,
    customer: pair.customer,
    days,
    settle: false,
  });
  const bell = new NotificationsPage(page);
  await bell.openAs(readViewer(pair, NotifiedRole.Customer).session, '/');
  await expect(bell.locateBellWithCount(NOTIFICATIONS_PAGE_SIZE + 1)).toBeVisible({
    timeout: LONG_TEST_MS,
  });
  await bell.openList();
  await expect(bell.rows).toHaveCount(NOTIFICATIONS_PAGE_SIZE);
  await bell.more.click();
  await expect(bell.rows).toHaveCount(NOTIFICATIONS_PAGE_SIZE + 1);
  await expect(bell.more).toHaveCount(0);
});

test('F-28 AC-2: the list shows its loading state', async ({ page, pair }) => {
  const bell = new NotificationsPage(page);
  const held = await lockNotificationList(page);
  await bell.openAs(readViewer(pair, NotifiedRole.Customer).session, '/');
  await bell.openList();
  await expect(bell.loading).toContainText(NOTIFICATION_TEXT.loading);
  await expect(bell.readAll).toBeDisabled();
  held.release();
  await expect(bell.loading).toHaveCount(0);
});

test('F-28 AC-2: the list shows its empty state', async ({ page, pair }) => {
  const bell = new NotificationsPage(page);
  await bell.openAs(readViewer(pair, NotifiedRole.Customer).session, '/');
  await bell.openList();
  await expect(bell.emptyTitle).toBeVisible();
  await expect(bell.rows).toHaveCount(0);
});

test('F-28 AC-2: the list shows its error state and «Повторити» reads it again', async ({
  page,
  pair,
}) => {
  await createNotification(pair, NotifiedEvent.Confirmed);
  const bell = new NotificationsPage(page);
  await failNotificationList(page);
  await bell.openAs(readViewer(pair, NotifiedRole.Customer).session, '/');
  await bell.openList();
  await expect(bell.error).toContainText(NOTIFICATION_TEXT.errorTitle);
  await expect(bell.rows).toHaveCount(0);
  await allowNotificationList(page);
  await bell.retry.click();
  await expect(bell.rows).toHaveCount(1);
  await expect(bell.error).toHaveCount(0);
});
