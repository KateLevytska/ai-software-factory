import { expect } from '@playwright/test';
import { DeskActionsPage } from './desk-actions.page.ts';
import { NotificationBellPage } from './notification-bell.page.ts';
import { AppRoute } from '../support/routes.ts';
import {
  JOURNEY_TEST_TIMEOUT_MS,
  LIST_REFRESH_TIMEOUT_MS,
  expectDocumentKept,
  markDocument,
  readDeskRecipient,
} from '../support/desk-journey.ts';
import { NOTIFICATION_TITLE, NotificationType } from '../support/desk-journey-texts.ts';
import { test } from '../support/fixtures/desk-journey.ts';
import { bookAtHotelOf, waitForNotification } from '../support/notifications.ts';
import { buildBookingsCount, RECEPTION_TEXT, readStateWord } from '../support/reception-texts.ts';

test("Q-03 AC-1: a customer's new booking appears on the open /reception without a reload @BKG-DESK-001 @BKG-NTF-001", async ({
  page,
  api,
  frontDesk,
  guest,
  reception,
}) => {
  test.setTimeout(JOURNEY_TEST_TIMEOUT_MS);
  await reception.open();
  await expect(reception.empty).toBeVisible();
  await markDocument(page);

  await bookAtHotelOf(api, { customer: guest, desk: frontDesk });

  const card = new DeskActionsPage(page).locateCard(guest.lastName);
  await expect(card).toBeVisible({ timeout: LIST_REFRESH_TIMEOUT_MS });
  await expect(card.getByText(readStateWord('REQUESTED'))).toBeVisible();
  await expect(reception.count).toHaveText(buildBookingsCount(1));
  await expect(reception.empty).toHaveCount(0);
  await expectDocumentKept(page);
});

test("Q-03 AC-1: the bell of the hotel's receptionist shows one unread notification of it @BKG-NTF-001", async ({
  page,
  api,
  frontDesk,
  guest,
  reception,
}) => {
  test.setTimeout(JOURNEY_TEST_TIMEOUT_MS);
  await bookAtHotelOf(api, { customer: guest, desk: frontDesk });
  await reception.open();
  const bell = new NotificationBellPage(page);

  await bell.expectUnread(1);
  await bell.open();
  await expect(bell.locateRows(NOTIFICATION_TITLE.BOOKING_CREATED_FOR_DESK)).toHaveCount(1);
});

test('Q-03 AC-1: opening the notification shows the booking on /reception @BKG-NTF-001 @BKG-DESK-001', async ({
  page,
  api,
  frontDesk,
  guest,
  reception,
}) => {
  test.setTimeout(JOURNEY_TEST_TIMEOUT_MS);
  const booking = await bookAtHotelOf(api, { customer: guest, desk: frontDesk });
  await waitForNotification(api, readDeskRecipient(frontDesk), {
    bookingId: booking.id,
    type: NotificationType.Created,
  });
  await reception.open();
  const bell = new NotificationBellPage(page);
  await bell.expectUnread(1);

  await bell.openRow(NOTIFICATION_TITLE.BOOKING_CREATED_FOR_DESK);

  await expect(page).toHaveURL(url => url.pathname === `${AppRoute.Reception}`);
  await expect(page).toHaveURL(url => url.searchParams.get('bookingId') === booking.id);
  await expect(page.getByText(RECEPTION_TEXT.fromNotification)).toBeVisible();
  await expect(new DeskActionsPage(page).locateCard(guest.lastName)).toBeVisible();
  await bell.expectUnread(0);
});

test('Q-03 AC-1: a receptionist of another hotel gets nothing @BKG-NTF-001 @BKG-AUTH-001', async ({
  api,
  frontDesk,
  guest,
  strangerPage,
}) => {
  test.setTimeout(JOURNEY_TEST_TIMEOUT_MS);
  const booking = await bookAtHotelOf(api, { customer: guest, desk: frontDesk });
  await waitForNotification(api, readDeskRecipient(frontDesk), {
    bookingId: booking.id,
    type: NotificationType.Created,
  });
  await strangerPage.goto(AppRoute.Reception);
  const bell = new NotificationBellPage(strangerPage);

  await bell.expectUnread(0);
  await bell.open();
  await expect(bell.empty).toBeVisible();
  await expect(bell.locateRows(NOTIFICATION_TITLE.BOOKING_CREATED_FOR_DESK)).toHaveCount(0);
});
