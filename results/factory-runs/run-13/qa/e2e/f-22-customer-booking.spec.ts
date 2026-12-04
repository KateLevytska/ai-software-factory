import { expect } from '@playwright/test';
import { AccountRole, createTestUser } from '../support/accounts.ts';
import { readBooking, sendBookingRead } from '../support/bookings.ts';
import { buildPhone } from '../support/free-rooms.ts';
import { test } from '../support/fixtures/room-booking.ts';
import { HttpStatus } from '../support/http.ts';
import { recordApiRequests } from '../support/network.ts';
import { readProfile } from '../support/profile.ts';
import {
  BAD_PHONES,
  buildRoomStay,
  listBookingPosts,
  ROOM_GUESTS,
  waitForBookingResponse,
} from '../support/room-booking.ts';
import { BOOKING_TEXT } from '../support/room-booking-texts.ts';
import { RoomBookingPage } from './room-booking.page.ts';

const REQUESTED = 'REQUESTED';
const LATER_DAYS = 30;

test('F-22 AC-3: a customer with a phone books at once, with no phone question', async ({
  page,
  api,
  made,
  stayRoom,
}) => {
  const stay = buildRoomStay(stayRoom);
  const view = new RoomBookingPage(page);
  const { sent } = await view.bookAsCustomer({ api, made }, stayRoom, stay);

  expect(sent).toMatchObject({
    roomId: stayRoom.room.id,
    checkIn: stay.checkIn,
    checkOut: stay.checkOut,
    guests: ROOM_GUESTS,
  });
  await expect(view.dialog).toHaveAccessibleName(BOOKING_TEXT.bookedTitle);
  await expect(view.phone).toHaveCount(0);
});

test('F-22 AC-3: the booking waits for the hotel, the summary stays and «Бронювання» leads to the bookings', async ({
  page,
  api,
  made,
  stayRoom,
}) => {
  const view = new RoomBookingPage(page);
  await view.bookAsCustomer({ api, made }, stayRoom, buildRoomStay(stayRoom));

  await expect(view.booked).toBeVisible();
  await expect(view.locateSummaryTerm(BOOKING_TEXT.checkIn)).toBeVisible();
  await expect(view.myBookings).toHaveAttribute('href', '/profile');
});

test('F-22 AC-3: the booking a customer makes in the dialog is stored as requested @BKG-LC-001', async ({
  page,
  api,
  made,
  stayRoom,
}) => {
  const view = new RoomBookingPage(page);
  const { token, booking } = await view.bookAsCustomer(
    { api, made },
    stayRoom,
    buildRoomStay(stayRoom)
  );

  expect((await readBooking(api, token, booking.id)).status).toBe(REQUESTED);
});

test('F-22 AC-3: the booking is the customer’s own, another customer cannot read it @BKG-AUTH-001', async ({
  page,
  api,
  made,
  stayRoom,
}) => {
  const view = new RoomBookingPage(page);
  const { token, booking } = await view.bookAsCustomer(
    { api, made },
    stayRoom,
    buildRoomStay(stayRoom)
  );
  const stranger = await createTestUser(api, made, { role: AccountRole.Customer });

  expect((await readBooking(api, token, booking.id)).id).toBe(booking.id);
  const refused = await sendBookingRead(api, stranger.session?.accessToken, booking.id);
  expect(refused.status()).toBe(HttpStatus.NotFound);
});

test('F-22 AC-3: a party as large as the room holds is booked with the guests of the search @BKG-INV-002', async ({
  page,
  api,
  made,
  stayRoom,
}) => {
  const view = new RoomBookingPage(page);
  const { token, booking } = await view.bookAsCustomer(
    { api, made },
    stayRoom,
    buildRoomStay(stayRoom)
  );

  expect(stayRoom.room.capacity).toBe(ROOM_GUESTS);
  expect((await readBooking(api, token, booking.id)).guests).toBe(ROOM_GUESTS);
});

test('F-22 AC-3: the booking has the stay of the search, check-out exclusive @BKG-INV-003', async ({
  page,
  api,
  made,
  stayRoom,
}) => {
  const stay = buildRoomStay(stayRoom);
  const view = new RoomBookingPage(page);
  const { token, booking } = await view.bookAsCustomer({ api, made }, stayRoom, stay);

  const stored = await readBooking(api, token, booking.id);
  expect({ checkIn: stored.checkIn, checkOut: stored.checkOut }).toEqual(stay);
});

test('F-22 AC-3: a customer without a phone is asked for it and nothing is booked yet', async ({
  page,
  api,
  made,
  stayRoom,
}) => {
  const requests = recordApiRequests(page);
  const view = new RoomBookingPage(page);
  await view.openPhoneQuestion({ api, made }, stayRoom, buildRoomStay(stayRoom));

  await expect(view.dialog).toHaveAccessibleName(BOOKING_TEXT.phoneTitle);
  await expect(view.bookInDialog).toBeDisabled();
  expect(listBookingPosts(requests)).toEqual([]);
});

test('F-22 AC-3: the phone question shows no error before anything is typed', async ({
  page,
  api,
  made,
  stayRoom,
}) => {
  const view = new RoomBookingPage(page);
  await view.openPhoneQuestion({ api, made }, stayRoom, buildRoomStay(stayRoom));

  await expect(view.phoneError).toHaveCount(0);
  await expect(view.phone).not.toHaveAttribute('aria-invalid', 'true');
});

for (const row of BAD_PHONES) {
  test(`F-22 AC-3: a phone ${row.name} shows its error at the field once the field is left`, async ({
    page,
    api,
    made,
    stayRoom,
  }) => {
    const view = new RoomBookingPage(page);
    await view.openPhoneQuestion({ api, made }, stayRoom, buildRoomStay(stayRoom));
    await view.phone.fill(row.phone);
    await view.phone.blur();

    await expect(view.phoneError).toBeVisible();
    await expect(view.phone).toHaveAttribute('aria-invalid', 'true');
    await expect(view.bookInDialog).toBeDisabled();
  });
}

test('F-22 AC-3: a phone outside the format sends nothing, however it is pressed', async ({
  page,
  api,
  made,
  stayRoom,
}) => {
  const requests = recordApiRequests(page);
  const view = new RoomBookingPage(page);
  await view.openPhoneQuestion({ api, made }, stayRoom, buildRoomStay(stayRoom));
  await view.phone.fill(BAD_PHONES[1].phone);
  await view.bookInDialog.click({ force: true });
  await view.phone.press('Enter');
  await expect(view.phoneError).toBeVisible();
  await expect(view.dialog).toHaveAccessibleName(BOOKING_TEXT.phoneTitle);

  // the witness: a request sent by one of the presses would be recorded before this one, so after a valid
  // phone the only booking request is the one carrying that phone
  const phone = buildPhone();
  await view.phone.fill(phone);
  const answered = waitForBookingResponse(page);
  await view.bookInDialog.click();
  expect((await answered).request().postDataJSON()).toMatchObject({ phone });
  await expect(view.dialog).toHaveAccessibleName(BOOKING_TEXT.bookedTitle);
  expect(listBookingPosts(requests)).toHaveLength(1);
});

test('F-22 AC-3: a valid phone books, goes to the account and the next booking is not asked for it', async ({
  page,
  api,
  made,
  stayRoom,
}) => {
  const phone = buildPhone();
  const view = new RoomBookingPage(page);
  const token = await view.openPhoneQuestion({ api, made }, stayRoom, buildRoomStay(stayRoom));
  await view.phone.fill(phone);
  const answered = waitForBookingResponse(page);
  await view.bookInDialog.click();

  expect((await answered).request().postDataJSON()).toMatchObject({ phone });
  await expect(view.dialog).toHaveAccessibleName(BOOKING_TEXT.bookedTitle);
  expect((await readProfile(api, token)).phone).toBe(phone);

  await view.openRoomDialog(stayRoom, buildRoomStay(stayRoom, LATER_DAYS));
  await view.bookInDialog.click();

  await expect(view.dialog).toHaveAccessibleName(BOOKING_TEXT.bookedTitle);
  await expect(view.phone).toHaveCount(0);
});

test('F-22 AC-3: «Назад» returns from the phone question to the room', async ({
  page,
  api,
  made,
  stayRoom,
}) => {
  const view = new RoomBookingPage(page);
  await view.openPhoneQuestion({ api, made }, stayRoom, buildRoomStay(stayRoom));
  await view.back.click();

  await expect(view.dialog).toHaveAccessibleName(stayRoom.room.name);
});
