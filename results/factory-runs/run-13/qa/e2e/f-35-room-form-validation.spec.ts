import { mergeTests } from '@playwright/test';
import { expect, test as browser } from '../support/fixtures/browser.ts';
import { test as roomsFixture } from '../support/fixtures/rooms.ts';
import { buildDescriptionCounter, ROOM_FORM_TEXT } from '../support/admin-rooms-texts.ts';
import {
  buildFieldsWithout,
  buildRoomFields,
  CREATE_METHOD,
  ROOM_DESCRIPTION_MAX,
  type RoomFields,
} from '../support/admin-rooms.ts';
import { createRoom, expectRoomListIds } from '../support/hotels.ts';
import { recordApiRequests } from '../support/network.ts';
import { AdminRoomFormPage } from './admin-room-form.page.ts';
import { AdminRoomsPage } from './admin-rooms.page.ts';
import { buildHotelRoomsRoute } from '../support/admin-hotels-texts.ts';

const test = mergeTests(browser, roomsFixture);

const OVER_LIMIT = 12;
const CHANGED_NAME = 'Changed by a test';
const CHANGED_PRICE = 3300;

interface ErrorRow {
  field: string;
  fill: RoomFields;
  text: string;
  tag: string;
}

const ERRORS: ErrorRow[] = [
  { field: ROOM_FORM_TEXT.name, fill: { name: '' }, text: ROOM_FORM_TEXT.nameRequired, tag: '' },
  {
    field: ROOM_FORM_TEXT.guests,
    fill: { capacity: 0 },
    text: ROOM_FORM_TEXT.guestsMin,
    tag: ' @BKG-INV-002',
  },
  {
    field: ROOM_FORM_TEXT.price,
    fill: { pricePerNight: 0 },
    text: ROOM_FORM_TEXT.priceMin,
    tag: '',
  },
];

const ROOM_REQUIRED_FIELDS: { label: string; key: keyof RoomFields }[] = [
  { label: ROOM_FORM_TEXT.name, key: 'name' },
  { label: ROOM_FORM_TEXT.category, key: 'category' },
  { label: ROOM_FORM_TEXT.rooms, key: 'roomsCount' },
  { label: ROOM_FORM_TEXT.guests, key: 'capacity' },
  { label: ROOM_FORM_TEXT.area, key: 'area' },
  { label: ROOM_FORM_TEXT.price, key: 'pricePerNight' },
];

test('F-35 AC-3: an untouched new form shows no error and «Зберегти» is disabled', async ({
  page,
  api,
  made,
  hotel,
}) => {
  const form = new AdminRoomFormPage(page);
  await form.openNewAsAdmin({ api, made }, hotel.id);

  await expect(form.alerts).toHaveCount(0);
  await expect(form.save).toBeDisabled();
});

for (const row of ERRORS) {
  test(`F-35 AC-3: «${row.field}» with a wrong value shows its error and «Зберегти» stays disabled${row.tag}`, async ({
    page,
    api,
    made,
    hotel,
  }) => {
    const form = new AdminRoomFormPage(page);
    await form.openNewAsAdmin({ api, made }, hotel.id);
    await form.enterFields(buildFieldsWithError(row));

    await expect(form.alerts.filter({ hasText: row.text })).toBeVisible();
    await expect(form.save).toBeDisabled();
  });
}

/** The valid room with the field of the row set to its wrong value. */
function buildFieldsWithError(row: ErrorRow): RoomFields {
  return { ...buildRoomFields(), ...row.fill };
}

for (const row of ROOM_REQUIRED_FIELDS) {
  test(`F-35 AC-3: «Зберегти» stays disabled while «${row.label}» is missing`, async ({
    page,
    api,
    made,
    hotel,
  }) => {
    const form = new AdminRoomFormPage(page);
    await form.openNewAsAdmin({ api, made }, hotel.id);

    await form.enterFields(buildFieldsWithout(buildRoomFields(), row.key));

    await expect(form.save).toBeDisabled();
  });
}

test('F-35 AC-3: «Зберегти» is enabled once every field is valid', async ({
  page,
  api,
  made,
  hotel,
}) => {
  const form = new AdminRoomFormPage(page);
  await form.openNewAsAdmin({ api, made }, hotel.id);

  await form.enterFields(buildRoomFields());

  await expect(form.save).toBeEnabled();
  await expect(form.alerts).toHaveCount(0);
});

test('F-35 AC-3: a description longer than the limit does not go past it', async ({
  page,
  api,
  made,
  hotel,
}) => {
  const form = new AdminRoomFormPage(page);
  await form.openNewAsAdmin({ api, made }, hotel.id);

  await form.enterFields({ description: 'd'.repeat(ROOM_DESCRIPTION_MAX + OVER_LIMIT) });

  await expect(form.counter).toHaveText(buildDescriptionCounter(ROOM_DESCRIPTION_MAX));
  await expect(form.description).toHaveValue('d'.repeat(ROOM_DESCRIPTION_MAX));
});

test('F-35 AC-3: leaving a changed new form asks first', async ({ page, api, made, hotel }) => {
  const form = new AdminRoomFormPage(page);
  await form.openNewAsAdmin({ api, made }, hotel.id);
  await form.enterFields({ name: CHANGED_NAME });

  await form.askToLeave();

  await expect(page).not.toHaveURL(buildHotelRoomsRoute(hotel.id));
});

test('F-35 AC-3: «Залишитись» keeps the form and what was typed', async ({
  page,
  api,
  made,
  hotel,
}) => {
  const form = new AdminRoomFormPage(page);
  await form.openNewAsAdmin({ api, made }, hotel.id);
  await form.enterFields({ name: CHANGED_NAME });
  await form.askToLeave();

  await form.stay.click();

  await expect(form.leaveDialog).toBeHidden();
  await expect(form.name).toHaveValue(CHANGED_NAME);
  await expect(page).not.toHaveURL(buildHotelRoomsRoute(hotel.id));
});

test('F-35 AC-3: «Вийти» leaves for the hotel’s rooms and saves nothing', async ({
  page,
  api,
  made,
  admin,
  hotel,
}) => {
  const requests = recordApiRequests(page);
  const form = new AdminRoomFormPage(page);
  await form.openNewAsAdmin({ api, made }, hotel.id);
  await form.enterFields(buildRoomFields());
  await form.askToLeave();

  await form.leave.click();

  await expect(page).toHaveURL(buildHotelRoomsRoute(hotel.id));
  await expect(new AdminRoomsPage(page).emptyTitle).toBeVisible();
  expect(requests.filter(request => request.method === CREATE_METHOD)).toEqual([]);
  const storedIds = await expectRoomListIds(admin, hotel.id);
  expect(storedIds).toEqual([]);
});

test('F-35 AC-3: an unchanged form leaves without a question', async ({
  page,
  api,
  made,
  admin,
  hotel,
}) => {
  const room = await createRoom(admin, hotel.id);
  const form = new AdminRoomFormPage(page);
  await form.openRoomAsAdmin({ api, made }, room.id);

  await form.back.click();

  await expect(page).toHaveURL(buildHotelRoomsRoute(hotel.id));
  await expect(form.leaveDialog).toHaveCount(0);
});

test('F-35 AC-3: leaving a changed room form asks first and names the room @BKG-RES-003', async ({
  page,
  api,
  made,
  admin,
  hotel,
}) => {
  const room = await createRoom(admin, hotel.id);
  const form = new AdminRoomFormPage(page);
  await form.openRoomAsAdmin({ api, made }, room.id);
  await form.enterFields({ pricePerNight: CHANGED_PRICE });

  await form.askToLeave();

  await expect(form.leaveDialog.getByText(room.name)).toBeVisible();
  await expect(page).not.toHaveURL(buildHotelRoomsRoute(hotel.id));
});
