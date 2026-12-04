import { mergeTests } from '@playwright/test';
import { expect, test as browser } from '../support/fixtures/browser.ts';
import { test as hotels } from '../support/fixtures/hotels.ts';
import {
  HOTEL_PHOTO_COUNT,
  PHOTO_UPLOAD_PATH,
  RENDITION_SIZES,
  STORED_PHOTO_FIRST,
  STORED_PHOTO_SECOND,
  STORED_PHOTO_THIRD,
} from '../support/admin-hotel-form-texts.ts';
import { createHotelWithPhotos } from '../support/admin-hotel-form.ts';
import { recordApiRequests } from '../support/network.ts';
import { PhotoFormat } from '../support/photos.ts';
import { PROFILE_TEXT } from '../support/profile-texts.ts';
import { buildBrowserPhoto, buildOtherTypeFiles } from '../support/profile-photo.ts';
import { QUEUE_MAIN_WORD, QUEUE_PROGRESS_NAME } from '../support/photos-texts.ts';
import { AdminHotelFormPage } from './admin-hotel-form.page.ts';

const test = mergeTests(browser, hotels);

/** The names of the rows of a hotel's three stored photos. */
const first = STORED_PHOTO_FIRST;
const second = STORED_PHOTO_SECOND;
const third = STORED_PHOTO_THIRD;

test('F-34 AC-2: photos chosen together join the queue in the order chosen', async ({
  page,
  api,
  made,
}) => {
  const form = new AdminHotelFormPage(page);
  await form.openNew({ api, made });
  const requests = recordApiRequests(page);
  const files = [
    { ...(await buildBrowserPhoto(page, PhotoFormat.Png)), fileName: 'first.png' },
    { ...(await buildBrowserPhoto(page, PhotoFormat.Jpeg)), fileName: 'second.jpg' },
    { ...(await buildBrowserPhoto(page, PhotoFormat.Webp)), fileName: 'third.webp' },
  ];
  await form.choosePhotos(files);
  await form.waitForUploads(
    requests,
    files.map(file => file.fileName)
  );

  await expect(form.photoRows).toHaveCount(HOTEL_PHOTO_COUNT);
  await expect(form.photoRows).toContainText(['first.png', 'second.jpg', 'third.webp']);
  await expect(form.photoAlerts).toHaveCount(0);
});

test('F-34 AC-2: the first photo of the queue is the cover and only it', async ({
  page,
  api,
  made,
}) => {
  const form = new AdminHotelFormPage(page);
  await form.openNew({ api, made });
  const requests = recordApiRequests(page);
  await form.choosePhotos([
    { ...(await buildBrowserPhoto(page, PhotoFormat.Png)), fileName: 'first.png' },
    { ...(await buildBrowserPhoto(page, PhotoFormat.Jpeg)), fileName: 'second.jpg' },
  ]);
  await form.waitForUploads(requests, ['first.png', 'second.jpg']);

  await expect(form.locatePhotoRow('first.png')).toContainText(QUEUE_MAIN_WORD);
  await expect(form.locatePhotoRow('second.jpg')).not.toContainText(QUEUE_MAIN_WORD);
});

test('F-34 AC-2: the browser sends the photo and each rendition of photos.srcsetWidths', async ({
  page,
  api,
  made,
}) => {
  const form = new AdminHotelFormPage(page);
  await form.openNew({ api, made });
  const requests = recordApiRequests(page);
  const photo = await buildBrowserPhoto(page, PhotoFormat.Png);
  await form.choosePhotos([photo]);
  await form.waitForUploads(requests, [photo.fileName]);

  await expect(form.photoAlerts).toHaveCount(0);
  expect(requests.filter(request => request.method === 'POST')).toEqual([
    { method: 'POST', path: PHOTO_UPLOAD_PATH },
  ]);
  for (const size of RENDITION_SIZES)
    expect(
      requests.filter(
        request => request.method === 'PUT' && request.path.endsWith(`/renditions/${size}`)
      )
    ).toHaveLength(1);
});

for (const other of buildOtherTypeFiles()) {
  test(`F-34 AC-2: ${other.name} shows its own error and the photo chosen with it is added`, async ({
    page,
    api,
    made,
  }) => {
    const form = new AdminHotelFormPage(page);
    await form.openNew({ api, made });
    const requests = recordApiRequests(page);
    const fine = { ...(await buildBrowserPhoto(page, PhotoFormat.Png)), fileName: 'fine.png' };
    await form.choosePhotos([fine, other.file]);
    await form.waitForUploads(requests, [fine.fileName]);

    await expect(form.locatePhotoRow(other.file.fileName).getByRole('alert')).toHaveText(
      PROFILE_TEXT.photoWrongType
    );
    await expect(form.photoAlerts).toHaveCount(1);
    await expect(form.locatePhotoRow('fine.png').getByRole('alert')).toHaveCount(0);
  });
}

test('F-12 AC-3: a photo being sent shows its progress', async ({ page, api, made }) => {
  const form = new AdminHotelFormPage(page);
  await form.openNew({ api, made });
  await page.route(`**${PHOTO_UPLOAD_PATH}`, async () => {
    await new Promise(() => undefined);
  });
  await form.choosePhotos([
    { ...(await buildBrowserPhoto(page, PhotoFormat.Png)), fileName: 'slow.png' },
  ]);

  await expect(
    form.locatePhotoRow('slow.png').getByRole('progressbar', { name: QUEUE_PROGRESS_NAME })
  ).toBeVisible();
});

test("F-34 AC-2: a hotel's photos are reordered with the buttons and the first is the cover", async ({
  page,
  api,
  made,
  desk,
}) => {
  const { hotel } = await createHotelWithPhotos(api, desk, { count: HOTEL_PHOTO_COUNT });
  const form = new AdminHotelFormPage(page);
  await form.openHotel({ api, made }, hotel.id);
  await expect(form.photoRows).toContainText([first, second, third]);
  await form.locateMoveDown(first).click();

  await expect(form.photoRows).toContainText([second, first, third]);
  await expect(form.locatePhotoRow(second)).toContainText(QUEUE_MAIN_WORD);
  await expect(form.locatePhotoRow(first)).not.toContainText(QUEUE_MAIN_WORD);
});

test('F-34 AC-2: a photo is removed from the queue and the next one is the cover', async ({
  page,
  api,
  made,
  desk,
}) => {
  const { hotel } = await createHotelWithPhotos(api, desk, { count: HOTEL_PHOTO_COUNT });
  const form = new AdminHotelFormPage(page);
  await form.openHotel({ api, made }, hotel.id);
  await expect(form.photoRows).toHaveCount(HOTEL_PHOTO_COUNT);
  await form.locateRemove(first).click();

  await expect(form.photoRows).toContainText([second, third]);
  await expect(form.photoRows).toHaveCount(HOTEL_PHOTO_COUNT - 1);
  await expect(form.locatePhotoRow(second)).toContainText(QUEUE_MAIN_WORD);
});

test('F-12 AC-3: the queue reorders by keyboard', async ({ page, api, made, desk }) => {
  const { hotel } = await createHotelWithPhotos(api, desk, { count: HOTEL_PHOTO_COUNT });
  const form = new AdminHotelFormPage(page);
  await form.openHotel({ api, made }, hotel.id);
  await expect(form.photoRows).toContainText([first, second, third]);
  await form.locateMoveUp(third).focus();
  await page.keyboard.press('Enter');

  await expect(form.photoRows).toContainText([first, third, second]);
});

test('F-12 AC-3: the queue removes a photo by keyboard', async ({ page, api, made, desk }) => {
  const { hotel } = await createHotelWithPhotos(api, desk, { count: HOTEL_PHOTO_COUNT });
  const form = new AdminHotelFormPage(page);
  await form.openHotel({ api, made }, hotel.id);
  await expect(form.photoRows).toHaveCount(HOTEL_PHOTO_COUNT);
  await form.locateRemove(second).focus();
  await page.keyboard.press('Enter');

  await expect(form.photoRows).toContainText([first, third]);
  await expect(form.photoRows).toHaveCount(HOTEL_PHOTO_COUNT - 1);
});

test('F-12 AC-3: a photo that failed has its own error and no progress', async ({
  page,
  api,
  made,
}) => {
  const form = new AdminHotelFormPage(page);
  await form.openNew({ api, made });
  const refused = buildOtherTypeFiles()[0]?.file;
  if (!refused) throw new Error('no file of another type to choose');
  await form.choosePhotos([refused]);

  const row = form.locatePhotoRow(refused.fileName);
  await expect(row.getByRole('alert')).toHaveText(PROFILE_TEXT.photoWrongType);
  await expect(row.getByRole('progressbar')).toHaveCount(0);
});
