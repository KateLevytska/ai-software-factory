import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { DeskActionsPage } from './desk-actions.page.ts';
import { MyBookingsPage } from './my-bookings.page.ts';
import { NotificationBellPage } from './notification-bell.page.ts';
import type { ReceptionPage } from './reception.page.ts';
import { AppRoute } from '../support/routes.ts';
import type { BrowserDesk } from '../support/desk.ts';
import { JOURNEY_TEST_TIMEOUT_MS, type DeskCustomer } from '../support/desk-journey.ts';
import { NOTIFICATION_TITLE, NotificationType } from '../support/desk-journey-texts.ts';
import { test } from '../support/fixtures/desk-journey.ts';
import { bookAtHotelOf, expectAnnounced, readRecipient } from '../support/notifications.ts';
import { readStateWord } from '../support/reception-texts.ts';

interface AnswerVisit {
  api: APIRequestContext;
  frontDesk: BrowserDesk;
  guest: DeskCustomer;
  page: Page;
  reception: ReceptionPage;
}

/** The customer books; the receptionist asks for a call and then confirms, as they do on `/reception`. */
async function bookThenCallAndConfirm(visit: AnswerVisit): Promise<string> {
  const booking = await bookAtHotelOf(visit.api, { customer: visit.guest, desk: visit.frontDesk });
  await visit.reception.open();
  const actions = new DeskActionsPage(visit.page);
  await actions.askToCall(visit.guest.lastName);
  await actions.confirm(visit.guest.lastName);
  return booking.id;
}

test('Q-03 AC-2: asking for a call and then confirming puts the card into each state @BKG-LC-001 @BKG-DESK-001', async ({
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
  const card = actions.locateCard(guest.lastName);
  await expect(card.getByText(readStateWord('REQUESTED'))).toBeVisible();

  await actions.askToCall(guest.lastName);
  await expect(card.getByText(readStateWord('NEEDS_CALL'))).toBeVisible();
  await expect(card.getByText(readStateWord('REQUESTED'))).toHaveCount(0);

  await actions.confirm(guest.lastName);
  await expect(card.getByText(readStateWord('CONFIRMED'))).toBeVisible();
  await expect(card.getByText(readStateWord('NEEDS_CALL'))).toHaveCount(0);
});

test("Q-03 AC-2: the customer's bell holds each answer once @BKG-NTF-001 @BKG-EVT-001", async ({
  page,
  api,
  frontDesk,
  guest,
  reception,
  customerPage,
}) => {
  test.setTimeout(JOURNEY_TEST_TIMEOUT_MS);
  const bookingId = await bookThenCallAndConfirm({ page, api, frontDesk, guest, reception });
  await expectAnnounced(api, readRecipient(guest), {
    bookingId,
    types: [NotificationType.CallRequested, NotificationType.Confirmed],
  });
  await customerPage.goto(AppRoute.Profile);
  const bell = new NotificationBellPage(customerPage);

  await bell.expectUnread(2);
  await bell.open();
  await expect(bell.locateRows(NOTIFICATION_TITLE.BOOKING_CALL_REQUESTED)).toHaveCount(1);
  await expect(bell.locateRows(NOTIFICATION_TITLE.BOOKING_CONFIRMED)).toHaveCount(1);
});

test('Q-03 AC-2: the customer has one e-mail for each answer @BKG-NTF-001 @BKG-EVT-001', async ({
  page,
  api,
  frontDesk,
  guest,
  reception,
}) => {
  test.setTimeout(JOURNEY_TEST_TIMEOUT_MS);
  const bookingId = await bookThenCallAndConfirm({ page, api, frontDesk, guest, reception });

  await expectAnnounced(api, readRecipient(guest), {
    bookingId,
    types: [NotificationType.CallRequested, NotificationType.Confirmed],
  });
});

test('Q-03 AC-2: the booking is confirmed on /profile @BKG-LC-001', async ({
  page,
  api,
  frontDesk,
  guest,
  reception,
  customerPage,
}) => {
  test.setTimeout(JOURNEY_TEST_TIMEOUT_MS);
  await bookThenCallAndConfirm({ page, api, frontDesk, guest, reception });
  const bookings = new MyBookingsPage(customerPage);

  await bookings.open();

  const card = bookings.locateCard(frontDesk.hotel.name);
  await expect(card.getByText(readStateWord('CONFIRMED'))).toBeVisible();
  await expect(card.getByText(readStateWord('REQUESTED'))).toHaveCount(0);
});
