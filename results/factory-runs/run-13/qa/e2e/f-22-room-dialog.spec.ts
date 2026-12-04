import { expect } from '@playwright/test';
import { AccountRole } from '../support/accounts.ts';
import { createBrowserUserSession } from '../support/browser-session.ts';
import { readFormattedDay } from '../support/dates.ts';
import {
  test,
  ROOM_DESCRIPTION,
  ROOM_NIGHT_PRICE,
  ROOM_PHOTO_COUNT,
} from '../support/fixtures/room-booking.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { readFormattedPrice } from '../support/prices.ts';
import { buildRoomStay, ROOM_GUESTS } from '../support/room-booking.ts';
import { BOOKING_TEXT } from '../support/room-booking-texts.ts';
import { RoomBookingPage } from './room-booking.page.ts';

const DIALOG_NIGHTS = 2;
const DIALOG_ONE_NIGHT = 1;
const CATEGORY_WORD = 'Двомісний';
const FACTS = '1 кімната · 2 гості · 25 м²';
const FEATURE_WORDS = ['Wi-Fi', 'Сніданок'];
const STAFF_VIEWER_ROLES = [AccountRole.Receptionist, AccountRole.Admin];

test("F-22 AC-1: a room's card opens a dialog titled with the room's name", async ({
  page,
  photoRoom,
}) => {
  const view = new RoomBookingPage(page);
  await view.open(photoRoom.hotel.id, buildRoomStay(photoRoom), ROOM_GUESTS);
  await expect(view.dialog).toHaveCount(0);

  await view.openRoom(photoRoom.room.name);

  await expect(view.dialog).toHaveAccessibleName(photoRoom.room.name);
});

test('F-22 AC-1: the dialog shows every photo of the room', async ({ page, photoRoom }) => {
  const view = new RoomBookingPage(page);
  await view.openRoomDialog(photoRoom, buildRoomStay(photoRoom));

  const thumbnails = view.dialog.getByRole('button', { name: /^Фото \d+$/ });
  await expect(thumbnails).toHaveCount(ROOM_PHOTO_COUNT);
  await expect(thumbnails.last()).toHaveAccessibleName(`Фото ${ROOM_PHOTO_COUNT}`);
});

test('F-22 AC-1: the dialog shows the category and the facts of the room @BKG-RES-001', async ({
  page,
  photoRoom,
}) => {
  const view = new RoomBookingPage(page);
  await view.openRoomDialog(photoRoom, buildRoomStay(photoRoom));

  await expect(view.dialog.getByText(CATEGORY_WORD, { exact: true })).toBeVisible();
  await expect(view.dialog.getByText(FACTS, { exact: true })).toBeVisible();
});

test("F-22 AC-1: the dialog shows the room's description in full", async ({ page, photoRoom }) => {
  const view = new RoomBookingPage(page);
  await view.openRoomDialog(photoRoom, buildRoomStay(photoRoom));

  await expect(view.dialog.getByText(ROOM_DESCRIPTION, { exact: true })).toBeVisible();
});

for (const word of FEATURE_WORDS) {
  test(`F-22 AC-1: the dialog shows the feature «${word}» of the room as a word`, async ({
    page,
    photoRoom,
  }) => {
    const view = new RoomBookingPage(page);
    await view.openRoomDialog(photoRoom, buildRoomStay(photoRoom));

    await expect(view.dialog.getByRole('listitem').filter({ hasText: word })).toBeVisible();
  });
}

test('F-22 AC-1: the dialog shows the check-in day with the hotel check-in time and the check-out day', async ({
  page,
  photoRoom,
}) => {
  const stay = buildRoomStay(photoRoom);
  const view = new RoomBookingPage(page);
  await view.openRoomDialog(photoRoom, stay);

  const { locale } = PRODUCT_CONFIG.identity;
  const checkIn = await readFormattedDay(page, stay.checkIn, locale);
  const checkOut = await readFormattedDay(page, stay.checkOut, locale);
  const checkInTime = PRODUCT_CONFIG.domain.stay.checkInTime;
  await expect(view.locateSummaryValue(`${checkIn}, з ${checkInTime}`)).toBeVisible();
  await expect(view.locateSummaryValue(checkOut)).toBeVisible();
});

test('F-22 AC-1: the dialog shows the guests of the search', async ({ page, photoRoom }) => {
  const view = new RoomBookingPage(page);
  await view.openRoomDialog(photoRoom, buildRoomStay(photoRoom));

  await expect(view.locateSummaryTerm(BOOKING_TEXT.guests)).toBeVisible();
  await expect(view.locateSummaryValue(`${ROOM_GUESTS} гості`)).toBeVisible();
});

test('F-22 AC-1: the dialog shows the price per night @BKG-RES-001', async ({
  page,
  photoRoom,
}) => {
  const view = new RoomBookingPage(page);
  await view.openRoomDialog(photoRoom, buildRoomStay(photoRoom));

  await expect(view.locateSummaryTerm(BOOKING_TEXT.perNight)).toBeVisible();
  const night = await readFormattedPrice(page, ROOM_NIGHT_PRICE);
  await expect(view.locateSummaryValue(night)).toBeVisible();
});

test('F-22 AC-1: the dialog shows the price of the stay, nights times the price per night @BKG-RES-001', async ({
  page,
  photoRoom,
}) => {
  const view = new RoomBookingPage(page);
  await view.openRoomDialog(photoRoom, buildRoomStay(photoRoom));

  await expect(view.locateSummaryTerm('Разом за 2 ночі')).toBeVisible();
  const total = await readFormattedPrice(page, DIALOG_NIGHTS * ROOM_NIGHT_PRICE);
  await expect(view.locateSummaryValue(total)).toBeVisible();
});

test('F-22 AC-1: the dialog shows the price of the stay even for one night @BKG-RES-001', async ({
  page,
  photoRoom,
}) => {
  const view = new RoomBookingPage(page);
  await view.openRoomDialog(photoRoom, buildRoomStay(photoRoom, 0, DIALOG_ONE_NIGHT));

  await expect(view.locateSummaryTerm('Разом за 1 ніч')).toBeVisible();
  const total = await readFormattedPrice(page, DIALOG_ONE_NIGHT * ROOM_NIGHT_PRICE);
  await expect(view.locateSummaryValue(total)).toHaveCount(2);
});

test('F-22 AC-1: the dialog offers the booking action', async ({ page, photoRoom }) => {
  const view = new RoomBookingPage(page);
  await view.openRoomDialog(photoRoom, buildRoomStay(photoRoom));

  await expect(view.bookInDialog).toBeEnabled();
});

for (const role of STAFF_VIEWER_ROLES) {
  test(`F-22 AC-5: a ${role.toLowerCase()} is offered «Докладніше» on the room's card, not «Забронювати»`, async ({
    page,
    api,
    made,
    photoRoom,
  }) => {
    await createBrowserUserSession({ page, api, made }, role);
    const view = new RoomBookingPage(page);
    await view.open(photoRoom.hotel.id, buildRoomStay(photoRoom), ROOM_GUESTS);

    await expect(view.locateCardAction(photoRoom.room.name, BOOKING_TEXT.details)).toBeVisible();
    await expect(view.locateCardAction(photoRoom.room.name, BOOKING_TEXT.book)).toHaveCount(0);
  });

  test(`F-22 AC-5: the dialog of a ${role.toLowerCase()} has «Закрити» and no booking action`, async ({
    page,
    api,
    made,
    photoRoom,
  }) => {
    await createBrowserUserSession({ page, api, made }, role);
    const view = new RoomBookingPage(page);
    await view.openRoomDialog(photoRoom, buildRoomStay(photoRoom), BOOKING_TEXT.details);

    await expect(
      view.dialog.getByRole('button', { name: BOOKING_TEXT.close }).last()
    ).toBeVisible();
    await expect(view.locateSummaryTerm(BOOKING_TEXT.perNight)).toBeVisible();
    await expect(view.bookInDialog).toHaveCount(0);
  });
}
