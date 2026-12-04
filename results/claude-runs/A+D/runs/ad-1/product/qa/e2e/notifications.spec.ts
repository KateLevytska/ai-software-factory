import type { Page, APIRequestContext } from '@playwright/test';
import type { TestAccount } from '../support/accounts.ts';
import { createBooking } from '../support/bookings.ts';
import type { TestRoom } from '../support/catalog.ts';
import { buildStay } from '../support/dates.ts';
import { expect, test } from '../support/fixtures.ts';
import { runOutboxRound } from '../support/mails.ts';
import { SignInPage } from './sign-in.page.ts';

/** How the bell names itself with one unread notification, and the new booking's title. */
const BELL_TEXT = {
  oneUnread: 'Сповіщення, 1 непрочитане',
  newBooking: 'Нове бронювання',
} as const;

/** A customer books the receptionist's room, the outbox delivers it, the receptionist signs in. */
async function signInAfterNewBooking(
  page: Page,
  api: APIRequestContext,
  people: { receptionist: TestAccount; customer: TestAccount; room: TestRoom }
): Promise<void> {
  const stay = buildStay({ fromToday: 30, nights: 2 });
  await createBooking(api, people.customer, { roomId: people.room.id, stay });
  await runOutboxRound(api);
  const signIn = new SignInPage(page);
  await signIn.open();
  await signIn.signIn(people.receptionist);
}

test('F-04 AC-1: a receptionist’s bell counts a new booking of their hotel @BKG-NTF-001', async ({
  page,
  api,
  receptionist,
  customer,
  room,
}) => {
  await signInAfterNewBooking(page, api, { receptionist, customer, room });
  await expect(page.getByRole('button', { name: BELL_TEXT.oneUnread })).toBeVisible();
});

test('F-04 AC-2: the bell lists the new booking in words @BKG-NTF-001', async ({
  page,
  api,
  receptionist,
  customer,
  room,
}) => {
  await signInAfterNewBooking(page, api, { receptionist, customer, room });
  await page.getByRole('button', { name: BELL_TEXT.oneUnread }).click();
  await expect(page.getByText(BELL_TEXT.newBooking)).toBeVisible();
});
