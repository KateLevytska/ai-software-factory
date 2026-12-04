import { expect } from '@playwright/test';
import { DeskActionsPage } from './desk-actions.page.ts';
import { HotelPage } from './hotel-page.page.ts';
import { MyBookingsPage } from './my-bookings.page.ts';
import { NotificationBellPage } from './notification-bell.page.ts';
import { buildHotelStay } from '../support/bookings.ts';
import { JOURNEY_TEXT } from '../support/customer-journey-texts.ts';
import { DESK_REJECTION_REASON } from '../support/desk.ts';
import { JOURNEY_TEST_TIMEOUT_MS } from '../support/desk-journey.ts';
import {
  DESK_JOURNEY_TEXT,
  NOTIFICATION_TITLE,
  NotificationType,
} from '../support/desk-journey-texts.ts';
import { test } from '../support/fixtures/desk-journey.ts';
import {
  NOTIFIED_FROM_TODAY,
  NOTIFIED_NIGHTS,
  bookAtHotelOf,
  expectAnnounced,
  readRecipient,
  waitForMails,
} from '../support/notifications.ts';
import { readStateWord } from '../support/reception-texts.ts';
import { AppRoute } from '../support/routes.ts';

test('Q-03 AC-3: rejecting a booking with a reason puts its card into the rejected state @BKG-LC-001 @BKG-DESK-001', async ({
  page,
  api,
  frontDesk,
  guest,
  reception,
}) => {
  test.setTimeout(JOURNEY_TEST_TIMEOUT_MS);
  await bookAtHotelOf(api, { customer: guest, desk: frontDesk });
  await reception.open();
  const actions = new DeskActionsPage(page);

  await actions.reject(guest.lastName, DESK_REJECTION_REASON);

  const card = actions.locateCard(guest.lastName);
  await expect(card.getByText(readStateWord('REJECTED'))).toBeVisible();
  await expect(card.getByText(readStateWord('REQUESTED'))).toHaveCount(0);
});

test('Q-03 AC-3: after the rejection the room is offered again for the stay @BKG-INV-001 @BKG-LC-001', async ({
  page,
  api,
  frontDesk,
  guest,
  reception,
  customerPage,
}) => {
  test.setTimeout(JOURNEY_TEST_TIMEOUT_MS);
  await bookAtHotelOf(api, { customer: guest, desk: frontDesk });
  const stay = buildHotelStay(frontDesk.hotel, NOTIFIED_FROM_TODAY, NOTIFIED_NIGHTS);
  const hotelPage = new HotelPage(customerPage);
  await hotelPage.expectNothingOffered(frontDesk.hotel.id, stay, frontDesk.room.name);
  await reception.open();

  await new DeskActionsPage(page).reject(guest.lastName, DESK_REJECTION_REASON);

  await hotelPage.expectOffered(frontDesk.hotel.id, stay, frontDesk.room.name);
});

test('Q-03 AC-3: the customer sees the reason in the notification @BKG-NTF-001 @BKG-EVT-001', async ({
  page,
  api,
  frontDesk,
  guest,
  reception,
  customerPage,
}) => {
  test.setTimeout(JOURNEY_TEST_TIMEOUT_MS);
  const booking = await bookAtHotelOf(api, { customer: guest, desk: frontDesk });
  await reception.open();
  await new DeskActionsPage(page).reject(guest.lastName, DESK_REJECTION_REASON);
  await expectAnnounced(api, readRecipient(guest), {
    bookingId: booking.id,
    types: [NotificationType.Rejected],
  });
  await customerPage.goto(AppRoute.Profile);
  const bell = new NotificationBellPage(customerPage);

  await bell.expectUnread(1);
  await bell.open();

  const row = bell.locateRows(NOTIFICATION_TITLE.BOOKING_REJECTED);
  await expect(row).toHaveCount(1);
  await expect(row).toContainText(`${DESK_JOURNEY_TEXT.reasonPrefix}${DESK_REJECTION_REASON}`);
});

test('Q-03 AC-3: the customer sees the reason in the e-mail @BKG-NTF-001', async ({
  page,
  api,
  frontDesk,
  guest,
  reception,
}) => {
  test.setTimeout(JOURNEY_TEST_TIMEOUT_MS);
  const booking = await bookAtHotelOf(api, { customer: guest, desk: frontDesk });
  await reception.open();
  await new DeskActionsPage(page).reject(guest.lastName, DESK_REJECTION_REASON);

  const mails = await waitForMails(api, readRecipient(guest), { bookingId: booking.id, count: 1 });

  expect(mails[0]?.text).toContain(DESK_REJECTION_REASON);
});

test("Q-03 AC-3: the customer sees the reason in the booking's details @BKG-LC-001", async ({
  page,
  api,
  frontDesk,
  guest,
  reception,
  customerPage,
}) => {
  test.setTimeout(JOURNEY_TEST_TIMEOUT_MS);
  await bookAtHotelOf(api, { customer: guest, desk: frontDesk });
  await reception.open();
  await new DeskActionsPage(page).reject(guest.lastName, DESK_REJECTION_REASON);
  const bookings = new MyBookingsPage(customerPage);
  await bookings.open();
  await bookings.openTab(JOURNEY_TEXT.cancelledTab);

  await bookings.locateAction(frontDesk.hotel.name, DESK_JOURNEY_TEXT.detailsAction).click();

  await expect(bookings.dialog).toContainText(DESK_REJECTION_REASON);
});
