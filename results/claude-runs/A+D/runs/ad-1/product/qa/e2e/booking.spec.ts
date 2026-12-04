import { buildAuthHeader } from '../support/accounts.ts';
import { type Listed, readBody } from '../support/body.ts';
import { BookingStatus, TEST_PHONE } from '../support/bookings.ts';
import { buildStay } from '../support/dates.ts';
import { expect, test } from '../support/fixtures.ts';
import { HOTEL_TEXT, HotelPage } from './hotel.page.ts';
import { SignInPage } from './sign-in.page.ts';

test('F-06 AC-3: a visitor sees a room’s details and Book asks them to sign in @BKG-RES-001', async ({
  page,
  hotel,
  room,
}) => {
  const hotelPage = new HotelPage(page);
  await hotelPage.open(hotel.id, buildStay({ fromToday: 30, nights: 2 }));
  await hotelPage.openRoom(room.name);
  await hotelPage.findBookButton().click();
  await expect(hotelPage.signInDialog).toBeVisible();
});

test('F-06 AC-3: after signing in the visitor is back at the same hotel and stay @BKG-RES-001', async ({
  page,
  hotel,
  room,
  customer,
}) => {
  const stay = buildStay({ fromToday: 30, nights: 2 });
  const hotelPage = new HotelPage(page);
  await hotelPage.open(hotel.id, stay);
  await hotelPage.openRoom(room.name);
  await hotelPage.findBookButton().click();
  await hotelPage.signInDialog.getByRole('link', { name: HOTEL_TEXT.signIn }).click();
  await new SignInPage(page).signIn(customer);
  await expect(page).toHaveURL(
    url =>
      url.pathname.endsWith(`/hotels/${hotel.id}`) &&
      url.searchParams.get('checkIn') === stay.checkIn
  );
});

test('F-06 AC-4: a customer gives a phone and books; the booking waits for the hotel @BKG-LC-001', async ({
  page,
  api,
  hotel,
  room,
  customer,
}) => {
  const signIn = new SignInPage(page);
  await signIn.open();
  await signIn.signIn(customer);
  const hotelPage = new HotelPage(page);
  await hotelPage.open(hotel.id, buildStay({ fromToday: 30, nights: 2 }));
  await hotelPage.openRoom(room.name);
  await hotelPage.findPhoneField().fill(TEST_PHONE);
  await hotelPage.findBookButton().click();
  await expect(hotelPage.findBookedMessage()).toBeVisible();
  const mine = await api.get('bookings', {
    headers: buildAuthHeader(customer),
    params: { tab: 'upcoming' },
  });
  expect(mine.status()).toBe(200);
  expect((await readBody<Listed>(mine)).items).toEqual([
    expect.objectContaining({ roomId: room.id, status: BookingStatus.Requested }),
  ]);
});
