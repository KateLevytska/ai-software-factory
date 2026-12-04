import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { DeskActionsPage } from './desk-actions.page.ts';
import { NotificationBellPage } from './notification-bell.page.ts';
import type { ReceptionPage } from './reception.page.ts';
import { createConfirmedDeskBooking } from '../support/desk-change.ts';
import type { BrowserDesk } from '../support/desk.ts';
import { JOURNEY_TEST_TIMEOUT_MS, type DeskCustomer } from '../support/desk-journey.ts';
import { NOTIFICATION_TITLE, NotificationType } from '../support/desk-journey-texts.ts';
import { test } from '../support/fixtures/desk-journey.ts';
import { createRoom, type Caller } from '../support/hotels.ts';
import { expectAnnounced, readRecipient } from '../support/notifications.ts';
import { readStateWord } from '../support/reception-texts.ts';
import { AppRoute } from '../support/routes.ts';

interface ChangeVisit {
  api: APIRequestContext;
  admin: Caller;
  frontDesk: BrowserDesk;
  guest: DeskCustomer;
  reception: ReceptionPage;
}

/** A confirmed booking of the guest and a second room in the hotel, with the receptionist's page open: the booking's id and the room's name. */
async function openConfirmedBooking(
  visit: ChangeVisit
): Promise<{ id: string; spareRoom: string }> {
  const spare = await createRoom(visit.admin, visit.frontDesk.hotel.id);
  const booking = await createConfirmedDeskBooking(visit.api, visit.frontDesk, visit.guest.user.id);
  await visit.reception.open();
  return { id: booking.id, spareRoom: spare.name };
}

/** The receptionist changes the booking to the spare room and then cancels it, waiting for the card to show each. */
async function changeThenCancel(page: Page, guest: DeskCustomer, spareRoom: string): Promise<void> {
  const actions = new DeskActionsPage(page);
  await actions.moveToRoom(guest.lastName, spareRoom);
  await expect(actions.locateCard(guest.lastName).getByText(spareRoom)).toBeVisible();
  await actions.cancel(guest.lastName);
  await expect(
    actions.locateCard(guest.lastName).getByText(readStateWord('CANCELLED'))
  ).toBeVisible();
}

test('Q-03 AC-4: changing a confirmed booking shows the new room and keeps it confirmed @BKG-LC-001 @BKG-LC-002 @BKG-DESK-001', async ({
  page,
  api,
  admin,
  frontDesk,
  guest,
  reception,
}) => {
  test.setTimeout(JOURNEY_TEST_TIMEOUT_MS);
  const { spareRoom } = await openConfirmedBooking({ api, admin, frontDesk, guest, reception });
  const actions = new DeskActionsPage(page);
  const card = actions.locateCard(guest.lastName);
  await expect(card.getByText(frontDesk.room.name)).toBeVisible();

  await actions.moveToRoom(guest.lastName, spareRoom);

  await expect(page).toHaveURL(url => url.pathname === `${AppRoute.Reception}`);
  await expect(card.getByText(spareRoom)).toBeVisible();
  await expect(card.getByText(frontDesk.room.name)).toHaveCount(0);
  await expect(card.getByText(readStateWord('CONFIRMED'))).toBeVisible();
  await expect(card.getByText(readStateWord('REQUESTED'))).toHaveCount(0);
});

test('Q-03 AC-4: cancelling a booking shows its card as cancelled @BKG-LC-001 @BKG-DESK-001', async ({
  page,
  api,
  admin,
  frontDesk,
  guest,
  reception,
}) => {
  test.setTimeout(JOURNEY_TEST_TIMEOUT_MS);
  await openConfirmedBooking({ api, admin, frontDesk, guest, reception });
  const actions = new DeskActionsPage(page);

  await actions.cancel(guest.lastName);

  const card = actions.locateCard(guest.lastName);
  await expect(card.getByText(readStateWord('CANCELLED'))).toBeVisible();
  await expect(card.getByText(readStateWord('CONFIRMED'))).toHaveCount(0);
});

test("Q-03 AC-4: the customer's bell holds the change and the cancellation once each @BKG-NTF-001 @BKG-EVT-001", async ({
  page,
  api,
  admin,
  frontDesk,
  guest,
  reception,
  customerPage,
}) => {
  test.setTimeout(JOURNEY_TEST_TIMEOUT_MS);
  const { spareRoom } = await openConfirmedBooking({ api, admin, frontDesk, guest, reception });
  await changeThenCancel(page, guest, spareRoom);
  await customerPage.goto(AppRoute.Profile);
  const bell = new NotificationBellPage(customerPage);

  await bell.expectUnread(2);
  await bell.open();
  await expect(bell.locateRows(NOTIFICATION_TITLE.BOOKING_CHANGED_BY_DESK)).toHaveCount(1);
  await expect(bell.locateRows(NOTIFICATION_TITLE.BOOKING_CANCELLED_BY_DESK)).toHaveCount(1);
});

test('Q-03 AC-4: the customer has one e-mail for the change and one for the cancellation @BKG-NTF-001', async ({
  page,
  api,
  admin,
  frontDesk,
  guest,
  reception,
}) => {
  test.setTimeout(JOURNEY_TEST_TIMEOUT_MS);
  const { id, spareRoom } = await openConfirmedBooking({ api, admin, frontDesk, guest, reception });
  await changeThenCancel(page, guest, spareRoom);

  await expectAnnounced(api, readRecipient(guest), {
    bookingId: id,
    types: [NotificationType.Changed, NotificationType.Cancelled],
  });
});
