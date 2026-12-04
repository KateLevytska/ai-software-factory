import { mergeTests } from '@playwright/test';
import { expect, test as browser } from '../support/fixtures/browser.ts';
import { test as roomsFixture } from '../support/fixtures/rooms.ts';
import { buildHotelRoomsRoute } from '../support/admin-hotels-texts.ts';
import { ROOM_FORM_TEXT } from '../support/admin-rooms-texts.ts';
import { buildRoomFields, CREATE_METHOD } from '../support/admin-rooms.ts';
import { createRoom, expectRoomList, readRoom, RoomCategory } from '../support/hotels.ts';
import { HttpStatus } from '../support/http.ts';
import { PhotoFormat } from '../support/photos.ts';
import { PROFILE_TEXT } from '../support/profile-texts.ts';

import { buildBrowserPhoto, buildOtherTypeFiles } from '../support/profile-photo.ts';
import { AdminRoomFormPage } from './admin-room-form.page.ts';
import { AdminRoomsPage } from './admin-rooms.page.ts';

const test = mergeTests(browser, roomsFixture);

const SAVED = {
  category: RoomCategory.Suite,
  roomsCount: 2,
  capacity: 3,
  area: 35,
  pricePerNight: 2750,
  features: ['balcony', 'wifi'],
};
const SECOND_PHOTO_NAME = 'qa-photo-second.png';

test('F-35 AC-3: one save writes the fields and the photo of a new room @BKG-RES-003', async ({
  page,
  api,
  made,
  admin,
  hotel,
}) => {
  const fields = buildRoomFields(SAVED);
  const form = new AdminRoomFormPage(page);
  await form.openNewAsAdmin({ api, made }, hotel.id);
  await form.enterFields(fields);
  await form.choosePhotos([await buildBrowserPhoto(page, PhotoFormat.Png)]);
  await expect(form.save).toBeEnabled();

  await form.submit();

  await expect(page).toHaveURL(buildHotelRoomsRoute(hotel.id));
  const saved = (await expectRoomList(admin, hotel.id)).items;
  expect(saved).toHaveLength(1);
  const [room] = saved;
  expect(room).toMatchObject({
    name: fields.name,
    category: SAVED.category,
    roomsCount: SAVED.roomsCount,
    capacity: SAVED.capacity,
    area: SAVED.area,
    description: fields.description,
    pricePerNight: { amount: SAVED.pricePerNight },
  });
  expect([...(room?.features ?? [])].sort()).toEqual([...SAVED.features].sort());
  expect(room?.photos).toHaveLength(1);
});

test('F-35 AC-3: after the save a toast says so and the room is in the list', async ({
  page,
  api,
  made,
  hotel,
}) => {
  const fields = buildRoomFields();
  const form = new AdminRoomFormPage(page);
  await form.openNewAsAdmin({ api, made }, hotel.id);
  await form.enterFields(fields);

  await form.submit();

  await expect(form.savedToast).toContainText(fields.name);
  await expect(new AdminRoomsPage(page).locateRow(fields.name)).toBeVisible();
});

test('F-35 AC-3: a chosen photo is uploaded and queued as the main one, without an error', async ({
  page,
  api,
  made,
  hotel,
}) => {
  const form = new AdminRoomFormPage(page);
  await form.openNewAsAdmin({ api, made }, hotel.id);
  const photo = await buildBrowserPhoto(page, PhotoFormat.Png);

  await form.choosePhotos([photo]);

  const row = form.locateQueueRow(photo.fileName);
  await expect(row).toContainText('Головне');
  await expect(row.getByRole('alert')).toHaveCount(0);
  await expect(row.getByRole('progressbar')).toHaveCount(0);
});

test('F-35 AC-3: a photo of another type shows its own error and the others are added', async ({
  page,
  api,
  made,
  hotel,
}) => {
  const form = new AdminRoomFormPage(page);
  await form.openNewAsAdmin({ api, made }, hotel.id);
  const good = await buildBrowserPhoto(page, PhotoFormat.Png);
  const other = buildOtherTypeFiles()[1]?.file;
  if (!other) throw new Error('the suite has no file of another type');

  await form.choosePhotos([good, other]);

  await expect(form.locateQueueRow(other.fileName).getByRole('alert')).toHaveText(
    PROFILE_TEXT.photoWrongType
  );
  await expect(form.locateQueueRow(good.fileName)).toContainText('Головне');
  await expect(form.locateQueueRow(good.fileName).getByRole('alert')).toHaveCount(0);
});

test('F-35 AC-3: a photo removed in the form is not saved with the room', async ({
  page,
  api,
  made,
  admin,
  hotel,
}) => {
  const form = new AdminRoomFormPage(page);
  await form.openNewAsAdmin({ api, made }, hotel.id);
  await form.enterFields(buildRoomFields());
  const first = await buildBrowserPhoto(page, PhotoFormat.Png);
  const second = { ...first, fileName: SECOND_PHOTO_NAME };
  await form.choosePhotos([first, second]);
  await expect(form.queueRows).toHaveCount(2);
  await form
    .locateQueueRow(first.fileName)
    .getByRole('button', { name: /^Прибрати/ })
    .click();
  await expect(form.queueRows).toHaveCount(1);

  await form.submit();

  await expect(page).toHaveURL(buildHotelRoomsRoute(hotel.id));
  const [room] = (await expectRoomList(admin, hotel.id)).items;
  expect(room?.photos).toHaveLength(1);
});

test('F-35 AC-3: a change of a room is saved in one save and the room keeps its id', async ({
  page,
  api,
  made,
  admin,
  hotel,
}) => {
  const room = await createRoom(admin, hotel.id, buildRoomFields());
  const form = new AdminRoomFormPage(page);
  await form.openRoomAsAdmin({ api, made }, room.id);
  await form.enterFields({ name: `${room.name} changed`, pricePerNight: SAVED.pricePerNight });

  await form.submit();

  await expect(page).toHaveURL(buildHotelRoomsRoute(hotel.id));
  await expect(new AdminRoomsPage(page).locateRow(`${room.name} changed`)).toBeVisible();
  const stored = await readRoom(admin, room.id);
  expect(stored.name).toBe(`${room.name} changed`);
  expect(stored.pricePerNight.amount).toBe(SAVED.pricePerNight);
  expect((await expectRoomList(admin, hotel.id)).items).toHaveLength(1);
});

test('F-35 AC-3: a server refusal of a field is shown at that field in words', async ({
  page,
  api,
  made,
  admin,
  hotel,
}) => {
  const form = new AdminRoomFormPage(page);
  await form.openNewAsAdmin({ api, made }, hotel.id);
  await form.enterFields(buildRoomFields({ pricePerNight: 10.005 }));

  const answer = page.waitForResponse(
    response => response.request().method() === CREATE_METHOD && response.url().endsWith('/rooms')
  );
  await form.submit();
  expect((await answer).status()).toBe(HttpStatus.Unprocessable);

  await expect(form.price).toHaveAccessibleDescription(ROOM_FORM_TEXT.priceMin);
  await expect(page).not.toHaveURL(buildHotelRoomsRoute(hotel.id));
  const stored = await expectRoomList(admin, hotel.id);
  expect(stored.total).toBe(0);
});
