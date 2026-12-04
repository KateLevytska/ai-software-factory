import { expect, mergeTests } from '@playwright/test';
import { AccountRole } from '../support/accounts.ts';
import { ADMIN_FORM_TEXT } from '../support/admin-journey-texts.ts';
import {
  formatMoney,
  OPEN_STAY_FROM_TODAY,
  PHOTO_SIDE_PX,
  type PageVisit,
} from '../support/admin-journey.ts';
import { createBrowserUserSession } from '../support/browser-session.ts';
import { buildSpacedPattern } from '../support/card-texts.ts';
import { createBookableRoom } from '../support/bookings.ts';
import { buildStay } from '../support/dates.ts';
import { test as browser } from '../support/fixtures/browser.ts';
import { test as rooms } from '../support/fixtures/rooms.ts';
import { buildHotelPrefix, createRoom, RoomCategory } from '../support/hotels.ts';
import { createSignedInCustomer } from '../support/profile.ts';
import { createReviewableBooking } from '../support/reviews.ts';
import { PhotoFormat } from '../support/photos.ts';
import { QUEUE_MAIN_WORD } from '../support/photos-texts.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { buildBrowserPhoto } from '../support/profile-photo.ts';
import { AdminRoomFormPage } from './admin-room-form.page.ts';
import { AdminRoomsPage } from './admin-rooms.page.ts';
import { HotelPage } from './hotel-page.page.ts';

const test = mergeTests(browser, rooms);

const SINGLE_WORD = 'Одномісний';
const ROOM_GUESTS_TEXT = '2 гості';

/** The rooms of the hotel as an admin sees them, with the question before the deletion of the room open. */
async function askToRemoveRoom(
  visit: PageVisit,
  hotelId: string,
  roomName: string
): Promise<AdminRoomsPage> {
  await signInAsAdmin(visit);
  const list = new AdminRoomsPage(visit.page);
  await list.open(hotelId);
  await list.askToRemove(roomName);
  return list;
}

async function signInAsAdmin(visit: PageVisit): Promise<void> {
  await createBrowserUserSession(visit, AccountRole.Admin);
}

test("F-35 AC-1: the hotel's rooms are listed by name with category, capacity and price per night @BKG-RES-003", async ({
  page,
  api,
  made,
  admin,
  hotel,
}) => {
  const later = await createRoom(admin, hotel.id, {
    name: `QA room b ${buildHotelPrefix()}`,
    category: RoomCategory.Single,
  });
  const first = await createRoom(admin, hotel.id, { name: `QA room a ${buildHotelPrefix()}` });
  await signInAsAdmin({ page, api, made });
  const list = new AdminRoomsPage(page);
  await list.open(hotel.id);

  await expect(list.rows.getByRole('heading', { level: 2 })).toHaveText([first.name, later.name]);
  await expect(list.locateRow(later.name)).toContainText(SINGLE_WORD);
  await expect(list.locateRow(first.name)).toContainText(ROOM_GUESTS_TEXT);
  await expect(
    list
      .locateRow(first.name)
      .getByText(buildSpacedPattern(await formatMoney(page, first.pricePerNight.amount)))
  ).toBeVisible();
});

test('F-35 AC-1: every row has «Змінити» and «Видалити», the page has «Додати» and there is no archive @BKG-RES-003', async ({
  page,
  api,
  made,
  admin,
  hotel,
}) => {
  const room = await createRoom(admin, hotel.id);
  await signInAsAdmin({ page, api, made });
  const list = new AdminRoomsPage(page);
  await list.open(hotel.id);

  await expect(list.addLink).toHaveAttribute('href', `/admin/hotels/${hotel.id}/rooms/new`);
  await expect(list.locateChangeLink(room.name)).toHaveAttribute('href', `/admin/rooms/${room.id}`);
  await expect(list.locateRemoveButton(room.name)).toBeVisible();
  await expect(page.getByText(/архів/i)).toHaveCount(0);
});

test('F-35 AC-2: the new form has every field of a room and a counter to the description limit @BKG-RES-003', async ({
  page,
  api,
  made,
  hotel,
}) => {
  await signInAsAdmin({ page, api, made });
  await page.goto(`/admin/hotels/${hotel.id}/rooms/new`);
  await expect(new AdminRoomFormPage(page).heading).toBeVisible();

  for (const label of [ADMIN_FORM_TEXT.roomName, ADMIN_FORM_TEXT.roomDescription]) {
    await expect(page.getByRole('textbox', { name: label })).toBeVisible();
  }
  await expect(page.getByRole('combobox', { name: ADMIN_FORM_TEXT.category })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Особливості номера' })).toBeAttached();
  for (const label of [
    ADMIN_FORM_TEXT.roomsCount,
    ADMIN_FORM_TEXT.capacity,
    ADMIN_FORM_TEXT.area,
    ADMIN_FORM_TEXT.price,
  ]) {
    await expect(page.getByRole('spinbutton', { name: label })).toBeVisible();
  }
  await expect(
    page.getByText(`0 / ${PRODUCT_CONFIG.domain.resources.unitDescriptionMaxLength}`, {
      exact: true,
    })
  ).toBeVisible();
});

test('F-35 AC-2: the form of a room opens with its values and its numbers show their unit @BKG-RES-003', async ({
  page,
  api,
  made,
  admin,
  hotel,
}) => {
  const room = await createRoom(admin, hotel.id);
  await signInAsAdmin({ page, api, made });
  await page.goto(`/admin/rooms/${room.id}`);

  await expect(page.getByRole('textbox', { name: ADMIN_FORM_TEXT.roomName })).toHaveValue(
    room.name
  );
  await expect(page.getByRole('textbox', { name: ADMIN_FORM_TEXT.roomDescription })).toHaveValue(
    room.description
  );
  await expect(page.getByRole('combobox', { name: ADMIN_FORM_TEXT.category })).toHaveText(
    'Двомісний'
  );
  await expect(page.getByRole('spinbutton', { name: ADMIN_FORM_TEXT.roomsCount })).toHaveValue(
    /^1\s+кімната$/
  );
  await expect(page.getByRole('spinbutton', { name: ADMIN_FORM_TEXT.capacity })).toHaveValue(
    /^2\s+гості$/
  );
  await expect(page.getByRole('spinbutton', { name: ADMIN_FORM_TEXT.area })).toHaveValue(
    /^25\s+м²$/
  );
  await expect(page.getByRole('spinbutton', { name: ADMIN_FORM_TEXT.price })).toHaveValue(
    /за ніч$/
  );
});

test('F-35 AC-3: «Зберегти» is disabled while a field is missing and a left field shows its error @BKG-RES-003', async ({
  page,
  api,
  made,
  hotel,
}) => {
  await signInAsAdmin({ page, api, made });
  await page.goto(`/admin/hotels/${hotel.id}/rooms/new`);
  const form = new AdminRoomFormPage(page);
  await expect(form.save).toBeDisabled();
  const name = page.getByRole('textbox', { name: ADMIN_FORM_TEXT.roomName });
  await name.focus();
  await name.blur();

  await expect(page.getByRole('alert').first()).toBeVisible();
  await expect(form.save).toBeDisabled();
});

test("F-35 AC-3: a 422 at the guests is shown under its field in the client's words @BKG-INV-002", async ({
  page,
  api,
  made,
  hotel,
}) => {
  const raw = 'raw server text for capacity';
  await page.route(`**/admin/hotels/${hotel.id}/rooms`, route =>
    route.request().method() === 'POST'
      ? route.fulfill({
          status: 422,
          contentType: 'application/problem+json',
          body: JSON.stringify({
            title: 'Unprocessable',
            status: 422,
            errors: [{ field: 'capacity', message: raw }],
          }),
        })
      : route.fallback()
  );
  await signInAsAdmin({ page, api, made });
  await page.goto(`/admin/hotels/${hotel.id}/rooms/new`);
  const form = new AdminRoomFormPage(page);
  await form.createRoom({
    name: `QA room ${buildHotelPrefix()}`,
    roomsCount: 1,
    capacity: 2,
    area: 25,
    price: 900,
    description: 'Номер',
  });

  const alert = page.getByRole('alert').first();
  await expect(alert).toBeVisible();
  await expect(alert).not.toContainText(raw);
  await expect(alert).not.toContainText('capacity');
});

test('F-35 AC-3: one save writes the changed fields and the list shows them @BKG-RES-003', async ({
  page,
  api,
  made,
  admin,
  hotel,
}) => {
  const room = await createRoom(admin, hotel.id);
  await signInAsAdmin({ page, api, made });
  await page.goto(`/admin/rooms/${room.id}`);
  const changed = `${room.name} new`;
  await page.getByRole('textbox', { name: ADMIN_FORM_TEXT.roomName }).fill(changed);
  await new AdminRoomFormPage(page).save.click();

  const list = new AdminRoomsPage(page);
  await list.open(hotel.id);
  await expect(list.locateRow(changed)).toBeVisible();
});

test('F-35 AC-3: leaving the form with unsaved changes asks first @BKG-RES-003', async ({
  page,
  api,
  made,
  admin,
  hotel,
}) => {
  const room = await createRoom(admin, hotel.id);
  await signInAsAdmin({ page, api, made });
  await page.goto(`/admin/rooms/${room.id}`);
  await page.getByRole('textbox', { name: ADMIN_FORM_TEXT.roomDescription }).fill('Інший опис');
  await page.getByRole('link', { name: ADMIN_FORM_TEXT.back, exact: true }).click();

  await expect(page.getByRole('dialog', { name: ADMIN_FORM_TEXT.leaveQuestion })).toBeVisible();
  await expect(page).toHaveURL(`/admin/rooms/${room.id}`);
});

test("F-35 AC-4: a room saved in the form is offered on its hotel's page @BKG-RES-001", async ({
  page,
  api,
  made,
  hotel,
}) => {
  await signInAsAdmin({ page, api, made });
  await page.goto(`/admin/hotels/${hotel.id}/rooms/new`);
  const form = new AdminRoomFormPage(page);
  const name = `QA room ${buildHotelPrefix()}`;
  await form.createRoom({
    name,
    roomsCount: 1,
    capacity: 2,
    area: 25,
    price: 900,
    description: 'Номер',
  });
  await expect(new AdminRoomsPage(page).locateRow(name)).toBeVisible();

  const stay = buildStay({ timeZone: hotel.timeZone, fromToday: OPEN_STAY_FROM_TODAY, nights: 2 });
  await new HotelPage(page).expectOffered(hotel.id, stay, name);
});

test('F-35 AC-5: «Видалити» asks first and closing the question deletes nothing @BKG-RES-003', async ({
  page,
  api,
  made,
  admin,
  hotel,
}) => {
  const room = await createRoom(admin, hotel.id);
  const list = await askToRemoveRoom({ page, api, made }, hotel.id, room.name);
  await list.cancelDeletion.click();

  await expect(list.dialog).toBeHidden();
  await expect(list.locateRow(room.name)).toBeVisible();
});

test('F-35 AC-5: a confirmed deletion removes the room from the list @BKG-RES-003', async ({
  page,
  api,
  made,
  admin,
  hotel,
}) => {
  const room = await createRoom(admin, hotel.id);
  const list = await askToRemoveRoom({ page, api, made }, hotel.id, room.name);
  await list.confirmDeletion.click();

  await expect(list.deletedToast).toBeVisible();
  await expect(list.locateRow(room.name)).toHaveCount(0);
});

test('F-35 AC-5: a room with a booking not over is not deleted and the page says why @BKG-RES-003', async ({
  page,
  api,
  made,
  admin,
}) => {
  const { hotel, room } = await createBookableRoom(admin, made);
  const customer = await createSignedInCustomer(api, made);
  await createReviewableBooking(
    api,
    { hotel, room },
    { customerId: customer.user.id, fromToday: OPEN_STAY_FROM_TODAY }
  );
  const list = await askToRemoveRoom({ page, api, made }, hotel.id, room.name);
  await list.confirmDeletion.click();

  await expect(list.refusedToast).toContainText(/бронювання/i);
  await expect(list.locateRow(room.name)).toBeVisible();
});

test('F-35 AC-3: a photo chosen in the room form joins the queue without an error @BKG-RES-003', async ({
  page,
  api,
  made,
  hotel,
}) => {
  await signInAsAdmin({ page, api, made });
  await page.goto(`/admin/hotels/${hotel.id}/rooms/new`);
  const form = new AdminRoomFormPage(page);
  await form.choosePhotos([await buildBrowserPhoto(page, PhotoFormat.Png, PHOTO_SIDE_PX)]);

  await expect(page.getByRole('listitem').filter({ hasText: 'qa-photo.png' })).toContainText(
    QUEUE_MAIN_WORD
  );
  await expect(page.getByText(ADMIN_FORM_TEXT.photoFailed)).toHaveCount(0);
});
