import { expect, test } from '../support/fixtures/notified.ts';
import { buildHotelStay } from '../support/bookings.ts';
import {
  readNotifications,
  NOTIFIED_NIGHTS,
  NOTIFIED_FROM_TODAY,
} from '../support/notifications.ts';
import {
  createNotification,
  createUnread,
  NotifiedEvent,
  NotifiedRole,
  readViewer,
} from '../support/notification-events.ts';
import { NOTIFICATION_SETUP_TIMEOUT_MS } from '../support/notification-browser.ts';
import { NOTIFICATION_TEXT } from '../support/notification-texts.ts';
import { AppRoute } from '../support/routes.ts';
import { RECEPTION_TEXT } from '../support/reception-texts.ts';
import { readUnread } from '../support/notifications.ts';
import { NotificationsPage } from './notifications.page.ts';
import { ReceptionPage } from './reception.page.ts';

const UNREAD_BEFORE = 2;

test('F-28 AC-3: a customer opens a notification and sees its booking on /profile @BKG-NTF-001', async ({
  page,
  pair,
}) => {
  const bookingId = await createNotification(pair, NotifiedEvent.Confirmed);
  const bell = new NotificationsPage(page);
  await bell.openAs(readViewer(pair, NotifiedRole.Customer).session, '/');
  await bell.openList();
  await bell.rows.first().click();
  await expect(page).toHaveURL(new RegExp(`${AppRoute.Profile}\\?.*${bookingId}`));
  await expect(page.getByRole('dialog', { name: new RegExp(pair.desk.hotel.name) })).toBeVisible();
});

test('F-28 AC-3: a receptionist opens a notification and sees its booking on /reception with its period @BKG-DESK-001', async ({
  page,
  pair,
}) => {
  const bookingId = await createNotification(pair, NotifiedEvent.Created);
  const bell = new NotificationsPage(page);
  await bell.openAs(readViewer(pair, NotifiedRole.Receptionist).session, '/');
  await bell.openList();
  await bell.rows.first().click();
  const reception = new ReceptionPage(page);
  await expect(page).toHaveURL(new RegExp(`${AppRoute.Reception}\\?`));
  await expect(reception.count).toHaveText(RECEPTION_TEXT.fromNotification);
  await expect(reception.cards).toHaveCount(1);
  const stay = buildHotelStay(pair.desk.hotel, NOTIFIED_FROM_TODAY, NOTIFIED_NIGHTS);
  const values = [...reception.readQuery().values()];
  expect(values).toEqual(expect.arrayContaining([bookingId, stay.checkIn, stay.checkOut]));
});

for (const role of [NotifiedRole.Customer, NotifiedRole.Receptionist]) {
  test(`F-28 AC-3: opening a notification of a ${role} marks it read and only it @BKG-NTF-001`, async ({
    page,
    pair,
  }) => {
    test.setTimeout(NOTIFICATION_SETUP_TIMEOUT_MS);
    const [first, second] = await createUnread(pair, role, UNREAD_BEFORE);
    const who = readViewer(pair, role).who;
    const bell = new NotificationsPage(page);
    await bell.openAs(readViewer(pair, role).session, '/');
    await expect(bell.locateBellWithCount(UNREAD_BEFORE)).toBeVisible();
    await bell.openList();
    await bell.rows.last().click();
    await expect(bell.locateBellWithCount(UNREAD_BEFORE - 1)).toBeVisible();
    const items = (await readNotifications(pair.api, who.token)).items;
    expect(items.find(item => item.bookingId === first)?.read).toBe(true);
    expect(items.find(item => item.bookingId === second)?.read).toBe(false);
  });

  test(`F-28 AC-3: «Прочитати» marks all notifications of a ${role} read and the bell shows no count @BKG-NTF-001`, async ({
    page,
    pair,
  }) => {
    test.setTimeout(NOTIFICATION_SETUP_TIMEOUT_MS);
    await createUnread(pair, role, UNREAD_BEFORE);
    const who = readViewer(pair, role).who;
    const bell = new NotificationsPage(page);
    await bell.openAs(readViewer(pair, role).session, '/');
    await expect(bell.locateBellWithCount(UNREAD_BEFORE)).toBeVisible();
    await bell.openList();
    await bell.readAll.click();
    await expect(bell.locateBellWithoutCount()).toBeVisible();
    await expect(bell.readAll).toBeDisabled();
    expect((await readUnread(pair.api, who.token)).count).toBe(0);
    await expect(bell.rows.filter({ hasText: NOTIFICATION_TEXT.unreadMark })).toHaveCount(0);
  });
}
