import { mergeTests, type Page } from '@playwright/test';
import { expect, test as browser } from '../support/fixtures/browser.ts';
import { test as hotels } from '../support/fixtures/hotels.ts';
import { ADMIN_HOTELS_TEXT } from '../support/admin-hotels-texts.ts';
import { createBookableRoom } from '../support/bookings.ts';
import { CONFIRMED_STATE, createStateBooking } from '../support/hotel-deletion.ts';
import { buildHotelPrefix, createHotel, sendHotelRead } from '../support/hotels.ts';
import { HttpStatus } from '../support/http.ts';
import { recordApiRequests } from '../support/network.ts';
import { AdminHotelsPage } from './admin-hotels.page.ts';

const test = mergeTests(browser, hotels);

const DELETE_METHOD = 'DELETE';
const CORNER_OFFSET_PX = 2;

/** One way to close the question without deleting. */
interface Closer {
  name: string;
  close: (admin: AdminHotelsPage, page: Page) => Promise<void>;
}

const CLOSERS: Closer[] = [
  { name: `«${ADMIN_HOTELS_TEXT.dialogCancel}»`, close: admin => admin.cancelDeletion.click() },
  { name: 'the ×', close: admin => admin.closeDialog.click() },
  { name: 'Escape', close: (_admin, page) => page.keyboard.press('Escape') },
  {
    name: 'a click outside the question',
    close: (_admin, page) => page.mouse.click(CORNER_OFFSET_PX, CORNER_OFFSET_PX),
  },
];

test('F-33 AC-2: «Видалити» asks first and names the hotel, and nothing is deleted yet', async ({
  page,
  api,
  made,
  desk,
}) => {
  const hotel = await createHotel(api, desk);
  const admin = new AdminHotelsPage(page);
  const requests = recordApiRequests(page);
  await admin.openAsAdminShowing({ api, made }, hotel.name);
  await expect(admin.locateRow(hotel.name)).toBeVisible();

  await admin.askToRemove(hotel.name);
  await expect(admin.dialog.getByText(hotel.name)).toBeVisible();
  await expect(admin.confirmDeletion).toBeVisible();
  await expect(admin.cancelDeletion).toBeVisible();
  expect(requests.filter(request => request.method === DELETE_METHOD)).toEqual([]);
  expect((await sendHotelRead(api, desk.token, hotel.id)).status()).toBe(HttpStatus.Ok);
});

test('F-33 AC-2: confirming deletes the hotel, which leaves the list, and only that hotel @BKG-RES-003', async ({
  page,
  api,
  made,
  desk,
}) => {
  const prefix = buildHotelPrefix();
  const doomed = await createHotel(api, desk, { name: `${prefix} A` });
  const kept = await createHotel(api, desk, { name: `${prefix} B` });
  const admin = new AdminHotelsPage(page);
  await admin.openAsAdminShowing({ api, made }, prefix);
  await expect(admin.rows).toHaveCount(2);

  await admin.askToRemove(doomed.name);
  await admin.confirmDeletion.click();

  await expect(admin.deletedToast).toContainText(doomed.name);
  await expect(admin.locateRow(doomed.name)).toHaveCount(0);
  await expect(admin.locateRow(kept.name)).toBeVisible();
  expect((await sendHotelRead(api, desk.token, doomed.id)).status()).toBe(HttpStatus.NotFound);
  expect((await sendHotelRead(api, desk.token, kept.id)).status()).toBe(HttpStatus.Ok);
});

for (const closer of CLOSERS) {
  test(`F-33 AC-2: closing the question with ${closer.name} deletes nothing`, async ({
    page,
    api,
    made,
    desk,
  }) => {
    const hotel = await createHotel(api, desk);
    const admin = new AdminHotelsPage(page);
    const requests = recordApiRequests(page);
    await admin.openAsAdminShowing({ api, made }, hotel.name);
    await admin.askToRemove(hotel.name);

    await closer.close(admin, page);

    await expect(admin.dialog).toBeHidden();
    await expect(admin.locateRow(hotel.name)).toBeVisible();
    await expect(admin.deletedToast).toHaveCount(0);
    expect(requests.filter(request => request.method === DELETE_METHOD)).toEqual([]);
    expect((await sendHotelRead(api, desk.token, hotel.id)).status()).toBe(HttpStatus.Ok);
  });
}

test('F-33 AC-2: a hotel with a booking not over yet is not deleted and the page says why @BKG-RES-003', async ({
  page,
  api,
  made,
  desk,
}) => {
  const bookable = await createBookableRoom({ api, token: desk.token }, made);
  await createStateBooking(api, bookable, CONFIRMED_STATE);
  const admin = new AdminHotelsPage(page);
  await admin.openAsAdminShowing({ api, made }, bookable.hotel.name);
  await admin.askToRemove(bookable.hotel.name);

  await admin.confirmDeletion.click();

  await expect(admin.refusedToast).toContainText(bookable.hotel.name);
  await expect(admin.refusedToast).toContainText(ADMIN_HOTELS_TEXT.refusedReason);
  await expect(admin.deletedToast).toHaveCount(0);
  await expect(admin.locateRow(bookable.hotel.name)).toBeVisible();
  expect((await sendHotelRead(api, desk.token, bookable.hotel.id)).status()).toBe(HttpStatus.Ok);
});
