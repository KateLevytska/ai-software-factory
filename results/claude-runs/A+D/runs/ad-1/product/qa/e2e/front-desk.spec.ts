import { buildAuthHeader } from '../support/accounts.ts';
import { readBody } from '../support/body.ts';
import { BookingStatus } from '../support/bookings.ts';
import { expect, test } from '../support/fixtures.ts';
import { DESK_TEXT, FrontDeskPage } from './front-desk.page.ts';
import { SignInPage } from './sign-in.page.ts';

/** The guest's name the registered customer of the fixtures has. */
const GUEST = 'Олена Тестова';

test('F-08 AC-3: a receptionist confirms an awaiting booking after the question @BKG-DESK-001', async ({
  page,
  api,
  receptionist,
  awaiting,
  customer,
}) => {
  const signIn = new SignInPage(page);
  await signIn.open();
  await signIn.signIn(receptionist);
  const desk = new FrontDeskPage(page);
  await desk.open();
  await desk.confirm(GUEST);
  await expect(page.getByText(DESK_TEXT.confirmed)).toBeVisible();
  await expect(desk.findBookingCard(GUEST).getByText(DESK_TEXT.confirmedState)).toBeVisible();
  const own = await api.get(`bookings/${awaiting.id}`, { headers: buildAuthHeader(customer) });
  expect(own.status()).toBe(200);
  expect((await readBody(own)).status).toBe(BookingStatus.Confirmed);
});

test('F-08 AC-3: a receptionist rejects a booking with a reason the customer sees @BKG-DESK-001', async ({
  page,
  api,
  receptionist,
  awaiting,
  customer,
}) => {
  const signIn = new SignInPage(page);
  await signIn.open();
  await signIn.signIn(receptionist);
  const desk = new FrontDeskPage(page);
  await desk.open();
  await desk.reject(GUEST, 'Номер на ремонті');
  await expect(page.getByText(DESK_TEXT.rejected)).toBeVisible();
  const own = await api.get(`bookings/${awaiting.id}`, { headers: buildAuthHeader(customer) });
  expect(own.status()).toBe(200);
  const rejected = await readBody(own);
  expect(rejected).toMatchObject({
    status: BookingStatus.Rejected,
    reason: 'Номер на ремонті',
  });
});
