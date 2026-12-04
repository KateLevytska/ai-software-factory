import { mergeTests } from '@playwright/test';
import { expect, test as browser } from '../support/fixtures/browser.ts';
import { test as hotels } from '../support/fixtures/hotels.ts';
import {
  SAMPLE_CHECK_IN_TIME,
  SAMPLE_COUNTRY,
  FORM_STARS,
  SAMPLE_TIME_ZONE,
} from '../support/admin-hotel-form-texts.ts';
import { createHotelWithPhotos, readSavedHotelNamed } from '../support/admin-hotel-form.ts';
import {
  buildHotelPrefix,
  buildLetterToken,
  buildMapLink,
  createReceptionist,
  readHotel,
} from '../support/hotels.ts';
import { buildOpenPhotoName } from '../support/photos-texts.ts';
import { recordApiRequests } from '../support/network.ts';
import { PhotoFormat } from '../support/photos.ts';
import { buildBrowserPhoto } from '../support/profile-photo.ts';
import { AMENITY_WORDS } from '../support/hotels-list-texts.ts';
import {
  FORM_LATITUDE,
  FORM_LONGITUDE,
  FormAmenity,
  HOTEL_PHOTO_COUNT,
  STORED_PHOTO_FIRST,
  STORED_PHOTO_THIRD,
} from '../support/admin-hotel-form-texts.ts';
import { AdminHotelFormPage } from './admin-hotel-form.page.ts';

const test = mergeTests(browser, hotels);

test('F-34 AC-3: the save is disabled while the form is empty', async ({ page, api, made }) => {
  const form = new AdminHotelFormPage(page);
  await form.openNew({ api, made });

  await expect(form.save).toBeDisabled();
});

test('F-34 AC-3: the save is enabled once every field is valid and disabled again when one is not', async ({
  page,
  api,
  made,
}) => {
  const form = new AdminHotelFormPage(page);
  await form.openNew({ api, made });
  await form.chooseRequiredValues({
    name: buildHotelPrefix(),
    stars: FORM_STARS,
    mapLink: buildMapLink(FORM_LATITUDE, FORM_LONGITUDE),
  });
  await expect(form.save).toBeEnabled();
  await form.name.fill('');

  await expect(form.save).toBeDisabled();
});

test('F-34 AC-3: the save writes the fields of the form and keeps the chosen time zone @BKG-RES-003 @BKG-INV-004', async ({
  page,
  api,
  made,
  desk,
}) => {
  const name = buildHotelPrefix();
  const lastName = `Qa${buildLetterToken()}`;
  const receptionist = await createReceptionist(api, desk, { firstName: 'Zoryana', lastName });
  const form = new AdminHotelFormPage(page);
  await form.openNew({ api, made });
  await form.chooseRequiredValues({
    name,
    stars: FORM_STARS,
    mapLink: buildMapLink(FORM_LATITUDE, FORM_LONGITUDE),
  });
  await form.description.fill('Saved by the form');
  await form.checkInTime.fill(SAMPLE_CHECK_IN_TIME);
  await form.chooseAmenity(AMENITY_WORDS.wifi);
  await form.chooseReceptionist(lastName, lastName);
  await form.save.click();
  await expect(form.savedToast).toBeVisible();

  const saved = await readSavedHotelNamed(api, desk, name);
  expect(saved).toMatchObject({
    name,
    city: name,
    country: SAMPLE_COUNTRY,
    stars: FORM_STARS,
    description: 'Saved by the form',
    timeZone: SAMPLE_TIME_ZONE,
    checkInTime: SAMPLE_CHECK_IN_TIME,
    amenities: [FormAmenity.Wifi],
    mapLink: buildMapLink(FORM_LATITUDE, FORM_LONGITUDE),
    location: { latitude: FORM_LATITUDE, longitude: FORM_LONGITUDE },
  });
  expect(saved.receptionists.map(item => item.id)).toEqual([receptionist.id]);
});

test("F-34 AC-3: the hotel's page shows the saved values and its map link @BKG-RES-001", async ({
  page,
  api,
  made,
  desk,
}) => {
  const name = buildHotelPrefix();
  const mapLink = buildMapLink(FORM_LATITUDE, FORM_LONGITUDE);
  const form = new AdminHotelFormPage(page);
  await form.openNew({ api, made });
  await form.chooseRequiredValues({ name, stars: FORM_STARS, mapLink });
  await form.description.fill('Shown on the page');
  await form.save.click();
  await expect(form.savedToast).toBeVisible();
  const saved = await readSavedHotelNamed(api, desk, name);
  await page.goto(`/hotels/${saved.id}`);

  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  await expect(page.getByText('Shown on the page')).toBeVisible();
  await expect(page.getByRole('link', { name: /Мапа/ })).toHaveAttribute('href', mapLink);
});

test('F-34 AC-3: the save writes the photos in the order and without the removed one @BKG-RES-003', async ({
  page,
  api,
  made,
  desk,
}) => {
  const { hotel, photos } = await createHotelWithPhotos(api, desk, { count: HOTEL_PHOTO_COUNT });
  const form = new AdminHotelFormPage(page);
  await form.openHotel({ api, made }, hotel.id);
  await expect(form.photoRows).toHaveCount(HOTEL_PHOTO_COUNT);
  await form.locateMoveDown(STORED_PHOTO_FIRST).click();
  await form.locateRemove(STORED_PHOTO_THIRD).click();
  await form.save.click();
  await expect(form.savedToast).toBeVisible();

  const saved = await readHotel(api, desk.token, hotel.id);
  expect(saved.photos.map(photo => photo.id)).toEqual([photos[1]?.id, photos[0]?.id]);
});

test("F-34 AC-3: after the save the hotel's page shows the new cover", async ({
  page,
  api,
  made,
  desk,
}) => {
  const { hotel, photos } = await createHotelWithPhotos(api, desk, { count: 2 });
  const form = new AdminHotelFormPage(page);
  await form.openHotel({ api, made }, hotel.id);
  await expect(form.photoRows).toHaveCount(2);
  await form.locateMoveDown(STORED_PHOTO_FIRST).click();
  await form.save.click();
  await expect(form.savedToast).toBeVisible();
  await page.goto(`/hotels/${hotel.id}`);

  const cover = page
    .getByRole('button', { name: buildOpenPhotoName(1), exact: true })
    .getByRole('presentation');
  await expect(cover).toHaveAttribute('src', new RegExp(photos[1]?.id ?? ''));
});

test('F-34 AC-3: the save is busy and disabled while it sends, then the hotel is saved', async ({
  page,
  api,
  made,
  desk,
}) => {
  const form = new AdminHotelFormPage(page);
  await form.openNew({ api, made });
  const name = buildHotelPrefix();
  await form.chooseRequiredValues({
    name,
    stars: FORM_STARS,
    mapLink: buildMapLink(FORM_LATITUDE, FORM_LONGITUDE),
  });
  const release = await form.holdNextSave();
  await form.save.click();

  await expect(form.save).toBeDisabled();
  await expect(form.save).toHaveAttribute('aria-busy', 'true');
  release();
  await expect(form.savedToast).toBeVisible();
  await readSavedHotelNamed(api, desk, name);
});

test('F-34 AC-3: the save writes the photos chosen in the form, the first as the cover @BKG-RES-003', async ({
  page,
  api,
  made,
  desk,
}) => {
  const name = buildHotelPrefix();
  const form = new AdminHotelFormPage(page);
  await form.openNew({ api, made });
  await form.chooseRequiredValues({
    name,
    stars: FORM_STARS,
    mapLink: buildMapLink(FORM_LATITUDE, FORM_LONGITUDE),
  });
  const requests = recordApiRequests(page);
  const files = [
    { ...(await buildBrowserPhoto(page, PhotoFormat.Png)), fileName: 'cover.png' },
    { ...(await buildBrowserPhoto(page, PhotoFormat.Jpeg)), fileName: 'other.jpg' },
  ];
  await form.choosePhotos(files);
  await form.waitForUploads(
    requests,
    files.map(file => file.fileName)
  );
  await form.save.click();
  await expect(form.savedToast).toBeVisible();

  const saved = await readSavedHotelNamed(api, desk, name);
  expect(saved.photos).toHaveLength(files.length);
  await page.goto(`/hotels/${saved.id}`);
  const cover = page
    .getByRole('button', { name: buildOpenPhotoName(1), exact: true })
    .getByRole('presentation');
  await expect(cover).toHaveAttribute('src', new RegExp(saved.photos[0]?.id ?? 'no-photo'));
});
