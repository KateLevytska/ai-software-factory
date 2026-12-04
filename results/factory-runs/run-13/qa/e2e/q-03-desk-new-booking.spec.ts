import { expect } from '@playwright/test';
import { DeskActionsPage } from './desk-actions.page.ts';
import { DeskCreatePage } from './desk-create.page.ts';
import { MyBookingsPage } from './my-bookings.page.ts';
import { NotificationBellPage } from './notification-bell.page.ts';
import { buildHotelStay } from '../support/bookings.ts';
import { expectDeskIds } from '../support/desk.ts';
import { buildVisitor } from '../support/desk-create.ts';
import { JOURNEY_TEST_TIMEOUT_MS, readDeskRecipient } from '../support/desk-journey.ts';
import { NOTIFICATION_TITLE, NotificationType } from '../support/desk-journey-texts.ts';
import { test } from '../support/fixtures/desk-journey.ts';
import {
  NOTIFIED_FROM_TODAY,
  NOTIFIED_NIGHTS,
  expectAnnounced,
  expectOnlyBookingsAnnounced,
  readRecipient,
} from '../support/notifications.ts';
import { buildGuestLine, RECEPTION_TEXT, readStateWord } from '../support/reception-texts.ts';
import { AppRoute } from '../support/routes.ts';

test("Q-03 AC-5: a booking made at the desk for the customer is in the customer's bookings @BKG-DESK-001 @BKG-AUTH-001", async ({
  page,
  frontDesk,
  guest,
  reception,
  customerPage,
}) => {
  test.setTimeout(JOURNEY_TEST_TIMEOUT_MS);
  await reception.open();
  const stay = buildHotelStay(frontDesk.hotel, NOTIFIED_FROM_TODAY, NOTIFIED_NIGHTS);
  const bookings = new MyBookingsPage(customerPage);
  await bookings.open();
  await expect(bookings.locateCard(frontDesk.hotel.name)).toHaveCount(0);

  const create = new DeskCreatePage(page);
  await create.open();
  await create.createForCustomer(guest.user.email, { stay, roomName: frontDesk.room.name });

  await bookings.open();
  const card = bookings.locateCard(frontDesk.hotel.name);
  await expect(card.getByText(readStateWord('CONFIRMED'))).toBeVisible();
  await expect(card.getByText(readStateWord('REQUESTED'))).toHaveCount(0);
});

test('Q-03 AC-5: a booking made at the desk for the customer gives the customer one notification @BKG-NTF-001 @BKG-EVT-001', async ({
  page,
  api,
  frontDesk,
  guest,
  reception,
  customerPage,
}) => {
  test.setTimeout(JOURNEY_TEST_TIMEOUT_MS);
  await reception.open();
  const stay = buildHotelStay(frontDesk.hotel, NOTIFIED_FROM_TODAY, NOTIFIED_NIGHTS);
  const create = new DeskCreatePage(page);
  await create.open();
  await create.createForCustomer(guest.user.email, { stay, roomName: frontDesk.room.name });
  await customerPage.goto(AppRoute.Profile);
  const bell = new NotificationBellPage(customerPage);

  await bell.expectUnread(1);
  await bell.open();

  await expect(bell.locateRows(NOTIFICATION_TITLE.BOOKING_CREATED_BY_DESK)).toHaveCount(1);
  const [bookingId] = await expectDeskIds(api, frontDesk.token, { guest: guest.lastName });
  await expectAnnounced(api, readRecipient(guest), {
    bookingId: bookingId ?? '',
    types: [NotificationType.Created],
  });
});

test('Q-03 AC-5: a booking made at the desk for the customer gives the customer one e-mail @BKG-NTF-001', async ({
  page,
  api,
  frontDesk,
  guest,
  reception,
}) => {
  test.setTimeout(JOURNEY_TEST_TIMEOUT_MS);
  await reception.open();
  const stay = buildHotelStay(frontDesk.hotel, NOTIFIED_FROM_TODAY, NOTIFIED_NIGHTS);
  const create = new DeskCreatePage(page);
  await create.open();

  await create.createForCustomer(guest.user.email, { stay, roomName: frontDesk.room.name });

  const [bookingId] = await expectDeskIds(api, frontDesk.token, { guest: guest.lastName });
  await expectAnnounced(api, readRecipient(guest), {
    bookingId: bookingId ?? '',
    types: [NotificationType.Created],
  });
});

test("Q-03 AC-5: a booking made at the desk for a visitor is in the desk's list as confirmed @BKG-DESK-001 @BKG-LC-001", async ({
  page,
  frontDesk,
  reception,
}) => {
  test.setTimeout(JOURNEY_TEST_TIMEOUT_MS);
  await reception.open();
  const stay = buildHotelStay(frontDesk.hotel, NOTIFIED_FROM_TODAY, NOTIFIED_NIGHTS);
  const visitor = buildVisitor();
  const create = new DeskCreatePage(page);
  await create.open();

  await create.createForVisitor(visitor, { stay, roomName: frontDesk.room.name });

  const card = new DeskActionsPage(page).locateCard(visitor.lastName);
  await expect(card.getByText(readStateWord('CONFIRMED'))).toBeVisible();
  await expect(
    card.getByText(buildGuestLine(RECEPTION_TEXT.visitor, visitor.firstName, visitor.lastName))
  ).toBeVisible();
  await expect(card.getByText(visitor.phone)).toBeVisible();
});

test('Q-03 AC-5: a booking made at the desk for a visitor notifies nobody @BKG-NTF-001 @BKG-DESK-001', async ({
  page,
  api,
  frontDesk,
  guest,
  reception,
}) => {
  test.setTimeout(JOURNEY_TEST_TIMEOUT_MS);
  await reception.open();
  const stay = buildHotelStay(frontDesk.hotel, NOTIFIED_FROM_TODAY, NOTIFIED_NIGHTS);
  const create = new DeskCreatePage(page);
  await create.open();
  await create.createForVisitor(buildVisitor(), { stay, roomName: frontDesk.room.name });
  const later = buildHotelStay(
    frontDesk.hotel,
    NOTIFIED_FROM_TODAY + NOTIFIED_NIGHTS,
    NOTIFIED_NIGHTS
  );
  await create.open();
  await create.createForCustomer(guest.user.email, { stay: later, roomName: frontDesk.room.name });
  const [bookingId] = await expectDeskIds(api, frontDesk.token, { guest: guest.lastName });

  await expectAnnounced(api, readRecipient(guest), {
    bookingId: bookingId ?? '',
    types: [NotificationType.Created],
  });

  await expectOnlyBookingsAnnounced(api, readRecipient(guest), [bookingId ?? '']);
  await expectOnlyBookingsAnnounced(api, readDeskRecipient(frontDesk), []);
});
