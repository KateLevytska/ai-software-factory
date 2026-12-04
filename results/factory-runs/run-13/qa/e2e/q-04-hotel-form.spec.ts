import { expect, mergeTests } from '@playwright/test';
import { AccountRole } from '../support/accounts.ts';
import { ADMIN_FORM_TEXT, ADMIN_JOURNEY_TEXT } from '../support/admin-journey-texts.ts';
import { HOTEL_FORM_TEXT } from '../support/admin-hotel-form-texts.ts';
import { PHOTO_SIDE_PX, type PageVisit } from '../support/admin-journey.ts';
import { createBrowserUserSession } from '../support/browser-session.ts';
import { test as browser } from '../support/fixtures/browser.ts';
import { test as rooms } from '../support/fixtures/rooms.ts';
import {
  buildHotelSave,
  buildMapLink,
  buildWebAddress,
  createOwnedHotel,
  type AdminHotel,
} from '../support/hotels.ts';
import { recordApiRequests } from '../support/network.ts';
import { PhotoFormat } from '../support/photos.ts';
import {
  buildMoveDownName,
  buildOpenPhotoName,
  buildRemoveName,
  QUEUE_MAIN_WORD,
} from '../support/photos-texts.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { buildBrowserPhoto, buildOtherTypeFiles } from '../support/profile-photo.ts';
import { AdminHotelFormPage, type HotelFormValues } from './admin-hotel-form.page.ts';
import { AdminHotelsPage } from './admin-hotels.page.ts';

const test = mergeTests(browser, rooms);

const CHANGED_CITY = 'Інше місто';
const NON_MAPS_HOST = 'example.com';
const UKRAINE = 'Україна';
const THREE_STARS = '3 зірки';
const BERLIN = { zone: 'Europe/Berlin', filter: 'Berlin' };

/** Valid values for every field of the form. */
function buildValidValues(): HotelFormValues {
  const save = buildHotelSave();
  return {
    name: save.name,
    city: 'Львів',
    country: UKRAINE,
    stars: THREE_STARS,
    description: ADMIN_JOURNEY_TEXT.hotelDescription,
    timeZone: BERLIN.zone,
    timeZoneFilter: BERLIN.filter,
    mapLink: buildMapLink(49.84, 24.03),
    amenity: 'Wi-Fi',
  };
}

async function openAsAdmin(visit: PageVisit): Promise<AdminHotelFormPage> {
  await createBrowserUserSession(visit, AccountRole.Admin);
  return new AdminHotelFormPage(visit.page);
}

/** The empty form of a new hotel with a PNG and a JPG chosen at once. */
async function openFormWithTwoPhotos(visit: PageVisit): Promise<AdminHotelFormPage> {
  const form = await openAsAdmin(visit);
  await form.open();
  await form.choosePhotos([
    await buildBrowserPhoto(visit.page, PhotoFormat.Png, PHOTO_SIDE_PX),
    await buildBrowserPhoto(visit.page, PhotoFormat.Jpeg, PHOTO_SIDE_PX),
  ]);
  return form;
}

/** The form of a hotel with a change that is not saved yet: the city. */
async function openChangedForm(visit: PageVisit, hotel: AdminHotel): Promise<AdminHotelFormPage> {
  const form = await openAsAdmin(visit);
  await form.openFilled(hotel.id, hotel.name);
  await form.locateTextbox(ADMIN_FORM_TEXT.city).fill(CHANGED_CITY);
  return form;
}

test('F-34 AC-1: the new form has every field of a hotel @BKG-RES-003', async ({
  page,
  api,
  made,
}) => {
  const form = await openAsAdmin({ page, api, made });
  await form.open();

  for (const label of [
    ADMIN_FORM_TEXT.hotelName,
    ADMIN_FORM_TEXT.city,
    ADMIN_FORM_TEXT.description,
    HOTEL_FORM_TEXT.mapLink,
  ]) {
    await expect(form.locateTextbox(label)).toBeVisible();
  }
  for (const label of [ADMIN_FORM_TEXT.country, ADMIN_FORM_TEXT.stars, ADMIN_FORM_TEXT.timeZone]) {
    await expect(form.locateCombobox(label)).toBeVisible();
  }
  await expect(page.getByText(ADMIN_FORM_TEXT.amenities, { exact: true })).toBeVisible();
  await expect(page.getByText('Рецепціоністи', { exact: true })).toBeVisible();
});

test('F-34 AC-1: no time zone is chosen at first @BKG-INV-004', async ({ page, api, made }) => {
  const form = await openAsAdmin({ page, api, made });
  await form.open();

  await expect(form.locateCombobox(ADMIN_FORM_TEXT.timeZone)).toHaveText(ADMIN_FORM_TEXT.timeZone);
});

test('F-34 AC-1: the check-in time is the default at first @BKG-INV-004', async ({
  page,
  api,
  made,
}) => {
  const form = await openAsAdmin({ page, api, made });
  await form.open();

  await expect(form.locateTextbox('Час заїзду')).toHaveValue(
    PRODUCT_CONFIG.domain.stay.checkInTime
  );
});

test('F-34 AC-1: the form of a hotel opens with its values @BKG-RES-003', async ({
  page,
  api,
  made,
  admin,
}) => {
  const hotel = await createOwnedHotel(admin, made, { country: UKRAINE, city: 'Київ' });
  const form = await openAsAdmin({ page, api, made });
  await form.openFilled(hotel.id, hotel.name);

  await expect(form.locateTextbox(ADMIN_FORM_TEXT.city)).toHaveValue(hotel.city);
  await expect(form.locateTextbox(ADMIN_FORM_TEXT.description)).toHaveValue(hotel.description);
  await expect(form.locateTextbox(HOTEL_FORM_TEXT.mapLink)).toHaveValue(hotel.mapLink);
  await expect(form.locateCombobox(ADMIN_FORM_TEXT.country)).toHaveText(UKRAINE);
  await expect(form.locateCombobox(ADMIN_FORM_TEXT.timeZone)).toHaveText(hotel.timeZone);
  await expect(form.locateCombobox(ADMIN_FORM_TEXT.stars)).toHaveText(THREE_STARS);
});

test('F-34 AC-2: two photos chosen at once both join the queue and none fails @BKG-RES-003', async ({
  page,
  api,
  made,
}) => {
  const form = await openFormWithTwoPhotos({ page, api, made });

  await expect(form.locatePhotoRow('qa-photo.png')).toBeVisible();
  await expect(form.locatePhotoRow('qa-photo.jpg')).toBeVisible();
  await expect(form.locatePhotoRow('qa-photo.png')).toContainText(QUEUE_MAIN_WORD);
  await expect(form.photoFailures).toHaveCount(0);
});

test('F-34 AC-2: a file of another type shows its own error and the photo chosen with it is added @BKG-RES-003', async ({
  page,
  api,
  made,
}) => {
  const form = await openAsAdmin({ page, api, made });
  await form.open();
  const [other] = buildOtherTypeFiles();
  await form.choosePhotos([
    await buildBrowserPhoto(page, PhotoFormat.Png, PHOTO_SIDE_PX),
    other!.file,
  ]);

  await expect(form.locatePhotoRow(other!.file.fileName)).toBeVisible();
  await expect(form.locatePhotoRow('qa-photo.png')).toBeVisible();
  await expect(form.locatePhotoRow('qa-photo.png')).toContainText(QUEUE_MAIN_WORD);
  await expect(form.locatePhotoRow('qa-photo.png')).not.toContainText(ADMIN_FORM_TEXT.photoFailed);
});

test('F-34 AC-2: a photo added is moved and removed in the form @BKG-RES-003', async ({
  page,
  api,
  made,
}) => {
  const form = await openFormWithTwoPhotos({ page, api, made });
  await expect(form.locatePhotoRow('qa-photo.png')).toContainText(QUEUE_MAIN_WORD);
  await page.getByRole('button', { name: buildMoveDownName('qa-photo.png') }).click();
  await expect(page.getByRole('listitem').first()).toContainText('qa-photo.jpg');
  await page.getByRole('button', { name: buildRemoveName('qa-photo.jpg') }).click();

  await expect(form.locatePhotoRow('qa-photo.jpg')).toHaveCount(0);
  await expect(form.locatePhotoRow('qa-photo.png')).toBeVisible();
});

test('F-34 AC-3: «Зберегти» is disabled while a field is invalid and enabled when all are valid @BKG-RES-003', async ({
  page,
  api,
  made,
}) => {
  const form = await openAsAdmin({ page, api, made });
  await form.open();
  await expect(form.save).toBeDisabled();

  await form.enterFields(buildValidValues());
  await expect(form.save).toBeEnabled();
  await form.locateTextbox(ADMIN_FORM_TEXT.hotelName).fill('');
  await expect(form.save).toBeDisabled();
});

test('F-34 AC-3: one save writes the changed fields and the hotel page shows them @BKG-RES-003', async ({
  page,
  api,
  made,
  admin,
}) => {
  const hotel = await createOwnedHotel(admin, made);
  const form = await openAsAdmin({ page, api, made });
  await form.openFilled(hotel.id, hotel.name);
  const changed = `${hotel.name} new`;
  await form.locateTextbox(ADMIN_FORM_TEXT.hotelName).fill(changed);
  await form.locateTextbox(ADMIN_FORM_TEXT.description).fill('Інший опис');
  await form.save.click();
  await expect(form.savedToast).toBeVisible();

  await page.goto(`/hotels/${hotel.id}`);
  await expect(page.getByRole('heading', { level: 1, name: changed })).toBeVisible();
  await expect(page.getByText('Інший опис', { exact: true })).toBeVisible();
});

test('F-34 AC-4: a link that is not a Google Maps link is refused at its field in words @BKG-RES-003', async ({
  page,
  api,
  made,
}) => {
  const form = await openAsAdmin({ page, api, made });
  await form.open();
  await form.enterFields({
    ...buildValidValues(),
    mapLink: buildWebAddress(NON_MAPS_HOST, '/place'),
  });
  await expect(form.save).toBeEnabled();
  await form.save.click();

  // the words are the field's own description, so the refusal is shown at the field and nowhere else needs to match
  await expect(form.mapLink).toHaveAccessibleDescription(
    new RegExp(HOTEL_FORM_TEXT.mapLinkRefused)
  );
  await expect(page).toHaveURL(/\/admin\/hotels\/new$/);
});

const REFUSED_FIELDS = [
  { field: 'timeZone', label: ADMIN_FORM_TEXT.timeZone },
  { field: 'receptionistIds', label: 'Рецепціоністи' },
] as const;

for (const row of REFUSED_FIELDS) {
  test(`F-34 AC-4: a 422 at ${row.field} is shown under its field in the client's words @BKG-RES-003`, async ({
    page,
    api,
    made,
  }) => {
    const raw = `raw server text for ${row.field}`;
    await page.route('**/admin/hotels', route =>
      route.request().method() === 'POST'
        ? route.fulfill({
            status: 422,
            contentType: 'application/problem+json',
            body: JSON.stringify({
              title: 'Unprocessable',
              status: 422,
              errors: [{ field: row.field, message: raw }],
            }),
          })
        : route.fallback()
    );
    const form = await openAsAdmin({ page, api, made });
    await form.open();
    await form.enterFields(buildValidValues());
    await form.save.click();

    const alert = page.getByRole('alert').first();
    await expect(alert).toBeVisible();
    await expect(alert).not.toContainText(raw);
    await expect(alert).not.toContainText(row.field);
  });
}

test('F-34 AC-5: leaving with unsaved changes asks first and staying keeps the values @BKG-RES-003', async ({
  page,
  api,
  made,
  admin,
}) => {
  const hotel = await createOwnedHotel(admin, made);
  const form = await openChangedForm({ page, api, made }, hotel);
  await form.back.click();

  await expect(form.leaveDialog).toBeVisible();
  await form.stay.click();
  await expect(form.leaveDialog).toBeHidden();
  await expect(page).toHaveURL(`/admin/hotels/${hotel.id}`);
  await expect(form.locateTextbox(ADMIN_FORM_TEXT.city)).toHaveValue(CHANGED_CITY);
});

test('F-34 AC-5: leaving from the question goes to the list @BKG-RES-003', async ({
  page,
  api,
  made,
  admin,
}) => {
  const hotel = await createOwnedHotel(admin, made);
  const form = await openChangedForm({ page, api, made }, hotel);
  await form.back.click();
  await form.leave.click();

  await expect(page).toHaveURL('/admin/hotels');
});

test('F-34 AC-5: leaving without a change asks nothing @BKG-RES-003', async ({
  page,
  api,
  made,
  admin,
}) => {
  const hotel = await createOwnedHotel(admin, made);
  const form = await openAsAdmin({ page, api, made });
  const requests = recordApiRequests(page);
  await form.openFilled(hotel.id, hotel.name);
  await form.back.click();

  await expect(page).toHaveURL('/admin/hotels');
  await expect(form.leaveDialog).toHaveCount(0);
  expect(requests.filter(request => request.method !== 'GET')).toEqual([]);
});

test('F-34 AC-3: a hotel saved with photos shows its cover on its page @BKG-RES-003', async ({
  page,
  api,
  made,
}) => {
  const form = await openAsAdmin({ page, api, made });
  await form.open();
  const values = buildValidValues();
  await form.enterFields(values);
  await form.choosePhotos([await buildBrowserPhoto(page, PhotoFormat.Png, PHOTO_SIDE_PX)]);
  await expect(form.locatePhotoRow('qa-photo.png')).toContainText(QUEUE_MAIN_WORD);
  await form.saveAndWaitForToast();

  const hotelId = await new AdminHotelsPage(page).readHotelId(values.name);
  made.hotelIds.push(hotelId);
  await page.goto(`/hotels/${hotelId}`);
  await expect(page.getByRole('button', { name: buildOpenPhotoName(1) })).toBeVisible();
});
