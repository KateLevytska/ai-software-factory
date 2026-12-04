import { buildHotelStay } from '../support/bookings.ts';
import { CardsPage } from './cards.page.ts';
import { bookRoomForVisitor, buildDeskStay, buildVisitor } from '../support/desk-create.ts';
import { expect, test } from '../support/fixtures/new-booking.ts';
import { createRoom } from '../support/hotels.ts';
import { buildTakenTitle } from '../support/desk-change-texts.ts';
import {
  buildCreatedText,
  buildOptionPattern,
  NEW_BOOKING_TEXT,
} from '../support/new-booking-texts.ts';
import { buildBookingsCount, buildGuestsText } from '../support/reception-texts.ts';

const NEXT_STAY_FROM_TODAY = 22;
const NEXT_STAY_NIGHTS = 2;
const ROOM_FOR_THREE = 3;

test('F-32 AC-3: only the rooms free for the stay are offered @BKG-INV-001', async ({
  bookingDialog,
  frontDesk,
  admin,
  api,
}) => {
  const freeRoom = await createRoom(admin, frontDesk.hotel.id);
  const stay = buildDeskStay(frontDesk);
  await bookRoomForVisitor(api, frontDesk, { stay });
  await bookingDialog.openRoomsFor(stay);

  await expect(bookingDialog.roomOptions).toHaveCount(1);
  await expect(bookingDialog.roomOptions.filter({ hasText: freeRoom.name })).toHaveCount(1);
  await expect(bookingDialog.roomOptions.filter({ hasText: frontDesk.room.name })).toHaveCount(0);
});

test('F-32 AC-3: a room booked for the days right after the stay is still offered @BKG-INV-001', async ({
  bookingDialog,
  frontDesk,
  admin,
  api,
}) => {
  const otherRoom = await createRoom(admin, frontDesk.hotel.id);
  const stay = buildDeskStay(frontDesk);
  const next = buildHotelStay(frontDesk.hotel, NEXT_STAY_FROM_TODAY, NEXT_STAY_NIGHTS);
  expect(next.checkIn).toBe(stay.checkOut);
  await bookRoomForVisitor(api, frontDesk, { stay: next });
  await bookingDialog.openRoomsFor(stay);

  await expect(bookingDialog.roomOptions).toHaveCount(2);
  await expect(bookingDialog.roomOptions.filter({ hasText: frontDesk.room.name })).toHaveCount(1);
  await expect(bookingDialog.roomOptions.filter({ hasText: otherRoom.name })).toHaveCount(1);
});

test('F-32 AC-3: the rooms of another hotel are never offered', async ({
  bookingDialog,
  frontDesk,
  otherDesk,
}) => {
  await bookingDialog.openRoomsFor(buildDeskStay(frontDesk));

  await expect(bookingDialog.roomOptions.filter({ hasText: frontDesk.room.name })).toHaveCount(1);
  await expect(bookingDialog.roomOptions.filter({ hasText: otherDesk.room.name })).toHaveCount(0);
});

test('F-32 AC-3: each offered room shows its price per night', async ({
  page,
  bookingDialog,
  frontDesk,
}) => {
  await bookingDialog.openRoomsFor(buildDeskStay(frontDesk));

  await expect(bookingDialog.roomOptions).toHaveCount(1);
  await expect(bookingDialog.roomOptions.first()).toHaveText(
    buildOptionPattern(
      frontDesk.room.name,
      await new CardsPage(page).readPrice(frontDesk.room.pricePerNight.amount)
    )
  );
});

test('F-32 AC-3: with no room free the dialog says so and cannot create @BKG-INV-001', async ({
  bookingDialog,
  frontDesk,
  api,
}) => {
  const stay = buildDeskStay(frontDesk);
  await bookRoomForVisitor(api, frontDesk, { stay });
  await bookingDialog.typeVisitor(buildVisitor());
  await bookingDialog.chooseStay(stay);

  await expect(bookingDialog.locateText(NEW_BOOKING_TEXT.noRoomsTitle)).toBeVisible();
  await expect(bookingDialog.locateText(new RegExp(frontDesk.hotel.name))).toBeVisible();
  await expect(bookingDialog.room).toBeDisabled();
  await expect(bookingDialog.create).toBeDisabled();
});

test('F-32 AC-3: more guests than a room holds leaves it out, a room for them is offered @BKG-INV-002', async ({
  bookingDialog,
  frontDesk,
  admin,
}) => {
  const bigRoom = await createRoom(admin, frontDesk.hotel.id, { capacity: ROOM_FOR_THREE });
  await bookingDialog.typeVisitor(buildVisitor());
  await bookingDialog.chooseGuests(ROOM_FOR_THREE);
  await expect(bookingDialog.locateGuests(buildGuestsText(ROOM_FOR_THREE))).toBeVisible();
  await bookingDialog.chooseStay(buildDeskStay(frontDesk));
  await bookingDialog.openRooms();

  await expect(bookingDialog.roomOptions).toHaveCount(1);
  await expect(bookingDialog.roomOptions.filter({ hasText: bigRoom.name })).toHaveCount(1);
  await expect(bookingDialog.roomOptions.filter({ hasText: frontDesk.room.name })).toHaveCount(0);
});

test('F-32 AC-3: with no room for that many guests the dialog says so @BKG-INV-002', async ({
  bookingDialog,
  frontDesk,
}) => {
  await bookingDialog.typeVisitor(buildVisitor());
  await bookingDialog.chooseGuests(ROOM_FOR_THREE);
  await bookingDialog.chooseStay(buildDeskStay(frontDesk));

  await expect(bookingDialog.locateText(NEW_BOOKING_TEXT.noRoomsTitle)).toBeVisible();
  await expect(bookingDialog.create).toBeDisabled();
});

test('F-32 AC-3: a room taken meanwhile shows a message and the rooms still free again @BKG-INV-001', async ({
  bookingDialog,
  frontDesk,
  admin,
  api,
}) => {
  const freeRoom = await createRoom(admin, frontDesk.hotel.id);
  const stay = buildDeskStay(frontDesk);
  await bookingDialog.prepareVisitorBooking(buildVisitor(), stay, frontDesk.room.name);
  await expect(bookingDialog.create).toBeEnabled();
  await bookRoomForVisitor(api, frontDesk, { stay });
  await bookingDialog.create.click();

  await expect(bookingDialog.locateText(buildTakenTitle(frontDesk.room.name))).toBeVisible();
  await expect(bookingDialog.locateText(NEW_BOOKING_TEXT.takenHint)).toBeVisible();
  await expect(bookingDialog.dialog).toBeVisible();
  await expect(bookingDialog.create).toBeDisabled();
  await bookingDialog.openRooms();
  await expect(bookingDialog.roomOptions).toHaveCount(1);
  await expect(bookingDialog.roomOptions.filter({ hasText: freeRoom.name })).toHaveCount(1);
  await expect(bookingDialog.roomOptions.filter({ hasText: frontDesk.room.name })).toHaveCount(0);
});

test('F-32 AC-3: after a room was taken the booking of a room still free is created @BKG-INV-001', async ({
  page,
  reception,
  bookingDialog,
  frontDesk,
  admin,
  api,
}) => {
  const freeRoom = await createRoom(admin, frontDesk.hotel.id);
  const stay = buildDeskStay(frontDesk);
  const visitor = buildVisitor();
  await bookingDialog.prepareVisitorBooking(visitor, stay, frontDesk.room.name);
  const rival = await bookRoomForVisitor(api, frontDesk, { stay });
  await bookingDialog.create.click();
  await expect(bookingDialog.locateText(buildTakenTitle(frontDesk.room.name))).toBeVisible();
  await bookingDialog.chooseRoom(freeRoom.name);
  await bookingDialog.create.click();

  await expect(page.getByText(buildCreatedText(visitor.firstName, visitor.lastName))).toBeVisible();
  await expect(reception.count).toHaveText(buildBookingsCount(2));
  const card = reception.locateCard(visitor.lastName);
  await expect(card).toHaveCount(1);
  await expect(card).toContainText(freeRoom.name);
  await expect(reception.locateCard(rival.guest.lastName)).toContainText(frontDesk.room.name);
});
