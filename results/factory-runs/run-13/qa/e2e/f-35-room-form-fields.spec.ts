import { mergeTests, type Locator } from '@playwright/test';
import { expect, test as browser } from '../support/fixtures/browser.ts';
import { test as roomsFixture } from '../support/fixtures/rooms.ts';
import {
  buildAreaText,
  buildDescriptionCounter,
  buildNightPricePattern,
  buildRoomsFieldText,
  buildSpacedValue,
  CATEGORY_WORDS,
  readFeatureWord,
  ROOM_FORM_TEXT,
} from '../support/admin-rooms-texts.ts';
import { buildRoomFields, ROOM_DESCRIPTION_MAX, type RoomFields } from '../support/admin-rooms.ts';
import { createRoom, RoomCategory } from '../support/hotels.ts';
import { buildGuestsText } from '../support/reception-texts.ts';
import { readBrowserPrice } from '../support/prices.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { AdminRoomFormPage } from './admin-room-form.page.ts';

const test = mergeTests(browser, roomsFixture);

const FEATURE_KEYS = PRODUCT_CONFIG.domain.roomFeatures;
const FORM_ROOM = {
  category: RoomCategory.Suite,
  roomsCount: 3,
  capacity: 4,
  area: 42,
  pricePerNight: 3100,
  description: 'Світлий номер із балконом',
  features: ['balcony', 'sea-view'],
};

interface FormFieldRow {
  label: string;
  locate: (form: AdminRoomFormPage) => Locator;
}

const FIELDS: FormFieldRow[] = [
  { label: ROOM_FORM_TEXT.name, locate: form => form.name },
  { label: ROOM_FORM_TEXT.category, locate: form => form.category },
  { label: ROOM_FORM_TEXT.rooms, locate: form => form.rooms },
  { label: ROOM_FORM_TEXT.guests, locate: form => form.guests },
  { label: ROOM_FORM_TEXT.area, locate: form => form.area },
  { label: ROOM_FORM_TEXT.price, locate: form => form.price },
  { label: ROOM_FORM_TEXT.description, locate: form => form.description },
];

for (const row of FIELDS) {
  test(`F-35 AC-2: the form has the field «${row.label}»`, async ({ page, api, made, hotel }) => {
    const form = new AdminRoomFormPage(page);
    await form.openNewAsAdmin({ api, made }, hotel.id);

    await expect(row.locate(form)).toBeVisible();
  });
}

test('F-35 AC-2: the form has the features and the photos', async ({ page, api, made, hotel }) => {
  const form = new AdminRoomFormPage(page);
  await form.openNewAsAdmin({ api, made }, hotel.id);

  await expect(form.main.getByText(ROOM_FORM_TEXT.features, { exact: true }).first()).toBeVisible();
  await expect(form.main.getByRole('heading', { name: ROOM_FORM_TEXT.photos })).toBeVisible();
  await expect(form.main.getByText(ROOM_FORM_TEXT.addPhotos, { exact: true })).toBeVisible();
});

test('F-35 AC-2: a new room is headed «Новий номер»', async ({ page, api, made, hotel }) => {
  const form = new AdminRoomFormPage(page);
  await form.openNewAsAdmin({ api, made }, hotel.id);

  await expect(
    page.getByRole('heading', { level: 1, name: ROOM_FORM_TEXT.newHeading })
  ).toBeVisible();
  await expect(form.name).toHaveValue('');
});

test('F-35 AC-2: the features are offered in words, one for each of domain.roomFeatures', async ({
  page,
  api,
  made,
  hotel,
}) => {
  const form = new AdminRoomFormPage(page);
  await form.openNewAsAdmin({ api, made }, hotel.id);

  await form.main.getByText(ROOM_FORM_TEXT.features, { exact: true }).first().click();

  const options = page.getByRole('option');
  await expect(options).toHaveCount(FEATURE_KEYS.length);
  await expect(options).toHaveText(FEATURE_KEYS.map(readFeatureWord));
});

test('F-35 AC-2: the description counter counts up to the limit', async ({
  page,
  api,
  made,
  hotel,
}) => {
  const form = new AdminRoomFormPage(page);
  await form.openNewAsAdmin({ api, made }, hotel.id);
  await expect(form.counter).toHaveText(buildDescriptionCounter(0));

  await form.enterFields({ description: FORM_ROOM.description });

  await expect(form.counter).toHaveText(buildDescriptionCounter(FORM_ROOM.description.length));
});

interface UnitRow {
  label: string;
  locate: (form: AdminRoomFormPage) => Locator;
  text: string;
  fields: RoomFields;
}

const UNIT_ROWS: UnitRow[] = [
  {
    label: ROOM_FORM_TEXT.rooms,
    text: buildRoomsFieldText(FORM_ROOM.roomsCount),
    locate: form => form.rooms,
    fields: { roomsCount: FORM_ROOM.roomsCount },
  },
  {
    label: ROOM_FORM_TEXT.guests,
    text: buildGuestsText(FORM_ROOM.capacity),
    locate: form => form.guests,
    fields: { capacity: FORM_ROOM.capacity },
  },
  {
    label: ROOM_FORM_TEXT.area,
    text: buildAreaText(FORM_ROOM.area),
    locate: form => form.area,
    fields: { area: FORM_ROOM.area },
  },
];

for (const row of UNIT_ROWS) {
  test(`F-35 AC-2: «${row.label}» shows its number with its unit once typed`, async ({
    page,
    api,
    made,
    hotel,
  }) => {
    const form = new AdminRoomFormPage(page);
    await form.openNewAsAdmin({ api, made }, hotel.id);

    await form.enterFields(row.fields);

    await expect(row.locate(form)).toHaveValue(buildSpacedValue(row.text));
  });
}

test('F-35 AC-2: «Ціна за ніч» shows the price by the shared formatter once typed', async ({
  page,
  api,
  made,
  hotel,
}) => {
  const form = new AdminRoomFormPage(page);
  await form.openNewAsAdmin({ api, made }, hotel.id);

  await form.enterFields({ pricePerNight: FORM_ROOM.pricePerNight });

  const price = await readBrowserPrice(page, FORM_ROOM.pricePerNight);
  await expect(form.price).toHaveValue(buildNightPricePattern(price));
});

test('F-35 AC-2: the form of a room is headed «Змінити номер» with the room and the hotel', async ({
  page,
  api,
  made,
  admin,
  hotel,
}) => {
  const room = await createRoom(admin, hotel.id, buildRoomFields());
  const form = new AdminRoomFormPage(page);
  await form.openRoomAsAdmin({ api, made }, room.id);

  await expect(
    page.getByRole('heading', { level: 1, name: ROOM_FORM_TEXT.changeHeading })
  ).toBeVisible();
  await expect(form.main.getByText(`${room.name} · ${hotel.name}`, { exact: true })).toBeVisible();
});

test('F-35 AC-2: a room’s form opens with its name, category and description with its counter', async ({
  page,
  api,
  made,
  admin,
  hotel,
}) => {
  const room = await createRoom(admin, hotel.id, buildRoomFields(FORM_ROOM));
  const form = new AdminRoomFormPage(page);
  await form.openRoomAsAdmin({ api, made }, room.id);

  await expect(form.name).toHaveValue(room.name);
  await expect(form.category).toHaveText(CATEGORY_WORDS[FORM_ROOM.category]);
  await expect(form.description).toHaveValue(FORM_ROOM.description);
  await expect(form.counter).toHaveText(buildDescriptionCounter(FORM_ROOM.description.length));
  expect(FORM_ROOM.description.length).toBeLessThan(ROOM_DESCRIPTION_MAX);
});

test('F-35 AC-2: a room’s form opens with its numbers, each with its unit', async ({
  page,
  api,
  made,
  admin,
  hotel,
}) => {
  const room = await createRoom(admin, hotel.id, buildRoomFields(FORM_ROOM));
  const form = new AdminRoomFormPage(page);
  await form.openRoomAsAdmin({ api, made }, room.id);

  await expect(form.rooms).toHaveValue(buildSpacedValue(buildRoomsFieldText(FORM_ROOM.roomsCount)));
  await expect(form.guests).toHaveValue(buildSpacedValue(buildGuestsText(FORM_ROOM.capacity)));
  await expect(form.area).toHaveValue(buildSpacedValue(buildAreaText(FORM_ROOM.area)));
  const price = await readBrowserPrice(page, FORM_ROOM.pricePerNight);
  await expect(form.price).toHaveValue(buildNightPricePattern(price));
});

test('F-35 AC-2: a room’s form opens with its features, in words', async ({
  page,
  api,
  made,
  admin,
  hotel,
}) => {
  const room = await createRoom(admin, hotel.id, buildRoomFields(FORM_ROOM));
  const form = new AdminRoomFormPage(page);
  await form.openRoomAsAdmin({ api, made }, room.id);

  await expect(
    form.main.getByText(FORM_ROOM.features.map(readFeatureWord).join(', '), { exact: true })
  ).toBeVisible();
});

test('F-35 AC-2: a room’s form opens with its photos in the queue', async ({
  page,
  api,
  made,
  admin,
  hotel,
  createFreePhotoId,
}) => {
  const room = await createRoom(admin, hotel.id, {
    ...buildRoomFields(),
    roomsCount: 1,
    capacity: 2,
    area: 25,
    pricePerNight: 2200,
    features: ['wifi'],
    photoIds: [await createFreePhotoId()],
  });
  const form = new AdminRoomFormPage(page);
  await form.openRoomAsAdmin({ api, made }, room.id);

  await expect(form.queueRows).toHaveCount(1);
});
