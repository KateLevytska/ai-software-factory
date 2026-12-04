import { buildAuthHeader } from '../support/accounts.ts';
import { createBooking } from '../support/bookings.ts';
import { buildStay } from '../support/dates.ts';
import { expect, test } from '../support/fixtures.ts';
import { MY_BOOKINGS_TEXT, ProfilePage } from './profile.page.ts';
import { SignInPage } from './sign-in.page.ts';

test('F-07 AC-1: a customer cancels an upcoming booking after the question @BKG-LC-002', async ({
  page,
  api,
  hotel,
  room,
  customer,
}) => {
  await createBooking(api, customer, {
    roomId: room.id,
    stay: buildStay({ fromToday: 30, nights: 2 }),
  });
  const signIn = new SignInPage(page);
  await signIn.open();
  await signIn.signIn(customer);
  const profile = new ProfilePage(page);
  await profile.open();
  await profile.cancelBooking(hotel.name);
  await expect(page.getByText(MY_BOOKINGS_TEXT.cancelled)).toBeVisible();
  await expect(profile.findBookingCard(hotel.name)).toHaveCount(0);
});

test('F-07 AC-1: a cancelled booking is under Cancelled with its state @BKG-LC-001', async ({
  page,
  api,
  hotel,
  room,
  customer,
}) => {
  const booking = await createBooking(api, customer, {
    roomId: room.id,
    stay: buildStay({ fromToday: 30, nights: 2 }),
  });
  const cancelled = await api.post(`bookings/${booking.id}/cancel`, {
    headers: buildAuthHeader(customer),
  });
  expect(cancelled.status()).toBe(200);
  const signIn = new SignInPage(page);
  await signIn.open();
  await signIn.signIn(customer);
  const profile = new ProfilePage(page);
  await profile.open();
  await profile.openTab(MY_BOOKINGS_TEXT.cancelledTab);
  await expect(
    profile.findBookingCard(hotel.name).getByText(MY_BOOKINGS_TEXT.cancelledState)
  ).toBeVisible();
});
