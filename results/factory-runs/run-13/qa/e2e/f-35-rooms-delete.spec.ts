import { mergeTests, type Page } from '@playwright/test';
import { expect, test as browser } from '../support/fixtures/browser.ts';
import { test as roomsFixture } from '../support/fixtures/rooms.ts';
import { test as hotels } from '../support/fixtures/hotels.ts';
import { ADMIN_ROOMS_TEXT } from '../support/admin-rooms-texts.ts';
import { OUTSIDE_CLICK_PX } from '../support/admin-rooms.ts';
import { createBookableRoom } from '../support/bookings.ts';
import { COMPLETED_STATE, CONFIRMED_STATE, createStateBooking } from '../support/hotel-deletion.ts';
import { buildRoomSave, createRoom, sendRoomRead } from '../support/hotels.ts';
import { HttpStatus } from '../support/http.ts';
import { recordApiRequests } from '../support/network.ts';
import { AdminRoomsPage } from './admin-rooms.page.ts';

const test = mergeTests(browser, roomsFixture, hotels);

const DELETION_METHOD = 'DELETE';

/** One way to close the question without deleting. */
interface DialogCloser {
  name: string;
  close: (rooms: AdminRoomsPage, page: Page) => Promise<void>;
}

const DIALOG_CLOSERS: DialogCloser[] = [
  { name: `«${ADMIN_ROOMS_TEXT.dialogCancel}»`, close: rooms => rooms.cancelDeletion.click() },
  { name: 'the ×', close: rooms => rooms.closeDialog.click() },
  { name: 'Escape', close: (_rooms, page) => page.keyboard.press('Escape') },
  {
    name: 'a click outside the deletion question',
    close: (_rooms, page) => page.mouse.click(OUTSIDE_CLICK_PX, OUTSIDE_CLICK_PX),
  },
];

test('F-35 AC-5: «Видалити» asks first and names the room, and nothing is deleted yet', async ({
  page,
  api,
  made,
  admin,
  hotel,
}) => {
  const room = await createRoom(admin, hotel.id);
  const rooms = new AdminRoomsPage(page);
  const requests = recordApiRequests(page);
  await rooms.openAsAdmin({ api, made }, hotel.id);
  await expect(rooms.locateRow(room.name)).toBeVisible();

  await rooms.askToRemove(room.name);

  await expect(rooms.dialog.getByText(room.name)).toBeVisible();
  await expect(rooms.confirmDeletion).toBeVisible();
  await expect(rooms.cancelDeletion).toBeVisible();
  expect(requests.filter(request => request.method === DELETION_METHOD)).toEqual([]);
  expect((await sendRoomRead(admin, room.id)).status()).toBe(HttpStatus.Ok);
});

test('F-35 AC-5: confirming deletes the room, which leaves the list, and only that room @BKG-RES-003', async ({
  page,
  api,
  made,
  admin,
  hotel,
}) => {
  const doomed = await createRoom(admin, hotel.id, { name: `${buildRoomSave().name} A` });
  const kept = await createRoom(admin, hotel.id, { name: `${buildRoomSave().name} B` });
  const rooms = new AdminRoomsPage(page);
  await rooms.openAsAdmin({ api, made }, hotel.id);
  await expect(rooms.rows).toHaveCount(2);

  await rooms.askToRemove(doomed.name);
  await rooms.confirmDeletion.click();

  await expect(rooms.deletedToast).toContainText(doomed.name);
  await expect(rooms.locateRow(doomed.name)).toHaveCount(0);
  await expect(rooms.locateRow(kept.name)).toBeVisible();
  expect((await sendRoomRead(admin, doomed.id)).status()).toBe(HttpStatus.NotFound);
  expect((await sendRoomRead(admin, kept.id)).status()).toBe(HttpStatus.Ok);
});

for (const closer of DIALOG_CLOSERS) {
  test(`F-35 AC-5: closing the question with ${closer.name} deletes nothing`, async ({
    page,
    api,
    made,
    admin,
    hotel,
  }) => {
    const room = await createRoom(admin, hotel.id);
    const rooms = new AdminRoomsPage(page);
    const requests = recordApiRequests(page);
    await rooms.openAsAdmin({ api, made }, hotel.id);
    await rooms.askToRemove(room.name);

    await closer.close(rooms, page);

    await expect(rooms.dialog).toBeHidden();
    await expect(rooms.locateRow(room.name)).toBeVisible();
    await expect(rooms.deletedToast).toHaveCount(0);
    expect(requests.filter(request => request.method === DELETION_METHOD)).toEqual([]);
    expect((await sendRoomRead(admin, room.id)).status()).toBe(HttpStatus.Ok);
  });
}

test('F-35 AC-5: a room with a booking not over yet is not deleted and the page says why @BKG-RES-003', async ({
  page,
  api,
  made,
  desk,
}) => {
  const bookable = await createBookableRoom({ api, token: desk.token }, made);
  await createStateBooking(api, bookable, CONFIRMED_STATE);
  const rooms = new AdminRoomsPage(page);
  await rooms.openAsAdmin({ api, made }, bookable.hotel.id);
  await rooms.askToRemove(bookable.room.name);

  await rooms.confirmDeletion.click();

  await expect(rooms.refusedToast).toContainText(bookable.room.name);
  await expect(rooms.refusedToast).toContainText(ADMIN_ROOMS_TEXT.refusedReason);
  await expect(rooms.deletedToast).toHaveCount(0);
  await expect(rooms.locateRow(bookable.room.name)).toBeVisible();
  expect((await sendRoomRead({ api, token: desk.token }, bookable.room.id)).status()).toBe(
    HttpStatus.Ok
  );
});

test('F-35 AC-5: a room whose bookings are all over is deleted @BKG-RES-003', async ({
  page,
  api,
  made,
  desk,
}) => {
  const bookable = await createBookableRoom({ api, token: desk.token }, made);
  await createStateBooking(api, bookable, COMPLETED_STATE);
  const rooms = new AdminRoomsPage(page);
  await rooms.openAsAdmin({ api, made }, bookable.hotel.id);
  await rooms.askToRemove(bookable.room.name);

  await rooms.confirmDeletion.click();

  await expect(rooms.deletedToast).toContainText(bookable.room.name);
  await expect(rooms.locateRow(bookable.room.name)).toHaveCount(0);
  expect((await sendRoomRead({ api, token: desk.token }, bookable.room.id)).status()).toBe(
    HttpStatus.NotFound
  );
});
