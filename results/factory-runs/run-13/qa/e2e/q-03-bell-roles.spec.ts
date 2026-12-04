import { expect } from '@playwright/test';
import { NotificationBellPage } from './notification-bell.page.ts';
import { AccountRole } from '../support/accounts.ts';
import { createBrowserUserSession } from '../support/browser-session.ts';
import { DeskAnswer, sendDeskAnswer } from '../support/desk-answers.ts';
import { JOURNEY_TEST_TIMEOUT_MS } from '../support/desk-journey.ts';
import { NOTIFICATION_TITLE, buildBookingDialogName } from '../support/desk-journey-texts.ts';
import { test } from '../support/fixtures/desk-journey.ts';
import { recordApiRequests } from '../support/network.ts';
import { bookAtHotelOf } from '../support/notifications.ts';
import { readStateWord } from '../support/reception-texts.ts';
import { AppRoute } from '../support/routes.ts';
import { ShellRoute } from '../support/routes.ts';

const NOTIFICATIONS_PATH = 'notifications';

test("F-28 AC-3: opening a customer's notification opens the booking on /profile and reads it @BKG-NTF-001 @BKG-AUTH-001", async ({
  api,
  frontDesk,
  guest,
  customerPage,
}) => {
  test.setTimeout(JOURNEY_TEST_TIMEOUT_MS);
  const booking = await bookAtHotelOf(api, { customer: guest, desk: frontDesk });
  const confirmed = await sendDeskAnswer(api, {
    token: frontDesk.token,
    bookingId: booking.id,
    answer: DeskAnswer.Confirm,
  });
  expect(confirmed.status()).toBe(200);
  await customerPage.goto(ShellRoute.Home);
  const bell = new NotificationBellPage(customerPage);
  await bell.expectUnread(1);

  await bell.openRow(NOTIFICATION_TITLE.BOOKING_CONFIRMED);

  await expect(customerPage).toHaveURL(url => url.pathname === `${AppRoute.Profile}`);
  await expect(
    customerPage.getByRole('dialog', { name: buildBookingDialogName(frontDesk.hotel.name) })
  ).toContainText(readStateWord('CONFIRMED'));
  await expect(customerPage).toHaveURL(url => url.searchParams.get('bookingId') === booking.id);
  await bell.expectUnread(0);
});

test('F-28 AC-3: reading all leaves no unread count @BKG-NTF-001', async ({
  api,
  frontDesk,
  guest,
  customerPage,
}) => {
  test.setTimeout(JOURNEY_TEST_TIMEOUT_MS);
  const booking = await bookAtHotelOf(api, { customer: guest, desk: frontDesk });
  for (const answer of [DeskAnswer.RequestCall, DeskAnswer.Confirm]) {
    const answered = await sendDeskAnswer(api, {
      token: frontDesk.token,
      bookingId: booking.id,
      answer,
    });
    expect(answered.status()).toBe(200);
  }
  await customerPage.goto(AppRoute.Profile);
  const bell = new NotificationBellPage(customerPage);
  await bell.expectUnread(2);
  await bell.open();

  await bell.readAll.click();

  await bell.expectUnread(0);
  await expect(bell.readAll).toBeDisabled();
});

test('F-28 AC-5: a visitor sees no bell and the client asks nothing about notifications @BKG-NTF-001', async ({
  page,
}) => {
  const requests = recordApiRequests(page);

  await page.goto(ShellRoute.Home);

  await expect(page.getByRole('banner')).toBeVisible();
  await expect.poll(() => requests.length).toBeGreaterThan(0);
  await expect(new NotificationBellPage(page).bell).toHaveCount(0);
  expect(requests.filter(request => request.path.includes(NOTIFICATIONS_PATH))).toEqual([]);
});

test('F-28 AC-5: an admin sees no bell and the client asks nothing about notifications @BKG-NTF-001', async ({
  page,
  api,
  made,
}) => {
  const requests = recordApiRequests(page);
  await createBrowserUserSession({ page, api, made }, AccountRole.Admin);

  await page.goto(AppRoute.AdminHotels);

  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect.poll(() => requests.some(request => request.path.includes('admin'))).toBe(true);
  await expect(new NotificationBellPage(page).bell).toHaveCount(0);
  expect(requests.filter(request => request.path.includes(NOTIFICATIONS_PATH))).toEqual([]);
});
