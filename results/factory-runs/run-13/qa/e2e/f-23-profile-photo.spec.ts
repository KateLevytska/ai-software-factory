import { expect, test } from '../support/fixtures/browser.ts';
import { AccountRole } from '../support/accounts.ts';
import { buildPersonName } from '../support/header-texts.ts';
import { buildLetterToken } from '../support/hotels.ts';
import { recordApiRequests } from '../support/network.ts';
import { PhotoFormat } from '../support/photos.ts';
import { buildQueueErrorText } from '../support/photos-texts.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import {
  buildBrowserPhoto,
  buildOtherTypeFiles,
  buildPngOfSize,
  waitForStoredPhotoId,
} from '../support/profile-photo.ts';
import { buildInitials, PROFILE_TEXT } from '../support/profile-texts.ts';
import { ProfilePage } from './profile.page.ts';

const PHOTO_LIMIT_BYTES = PRODUCT_CONFIG.photos.maxUploadBytes;
const CHOSEN_PHOTO_FORMATS = Object.values(PhotoFormat).filter(format =>
  PRODUCT_CONFIG.photos.formats.map(String).includes(format)
);
const COMPRESSED_SOURCE_BYTES = 1_000_000;

for (const format of CHOSEN_PHOTO_FORMATS) {
  test(`F-23 AC-3: a chosen ${format} photo is shown in place of the initials`, async ({
    page,
    api,
    made,
  }) => {
    const names = buildPersonName(buildLetterToken());
    const profile = new ProfilePage(page);
    await profile.signInAndOpen({ api, made }, { role: AccountRole.Customer, ...names });
    await expect(profile.locateText(buildInitials(names))).toBeVisible();
    await profile.choosePhoto(await buildBrowserPhoto(page, format));
    await expect(profile.locateText(buildInitials(names))).toHaveCount(0);

    await profile.expectShowsPhoto(await waitForStoredPhotoId({ page, api, made }));
  });
}

test('F-23 AC-3: a chosen photo is compressed to the product format before it is sent', async ({
  page,
  api,
  made,
}) => {
  const profile = new ProfilePage(page);
  await profile.signInAndOpen({ api, made });
  const source = buildPngOfSize(COMPRESSED_SOURCE_BYTES);
  const upload = page.waitForRequest(
    request => request.method() === 'PUT' && new URL(request.url()).pathname === '/me/photo'
  );
  await profile.choosePhoto(source);
  const request = await upload;

  expect(request.headers()['content-type']).toBe(PRODUCT_CONFIG.photos.outputFormat);
  expect((await request.sizes()).requestBodySize).toBeLessThan(source.buffer.length);
});

test('F-23 AC-3: a chosen photo replaces the former one', async ({ page, api, made }) => {
  const names = buildPersonName(buildLetterToken());
  const profile = new ProfilePage(page);
  await profile.signInAndOpen({ api, made }, { role: AccountRole.Customer, ...names });
  await profile.choosePhoto(await buildBrowserPhoto(page, PhotoFormat.Png));
  await expect(profile.locateText(buildInitials(names))).toHaveCount(0);
  const former = await waitForStoredPhotoId({ page, api, made });
  await profile.expectShowsPhoto(former);
  await profile.choosePhoto(await buildBrowserPhoto(page, PhotoFormat.Jpeg));
  const replacing = await waitForStoredPhotoId({ page, api, made }, former);

  await profile.expectShowsPhoto(replacing);
  expect((await profile.readShownPictureSources()).some(src => src.includes(former))).toBe(false);
});

test('F-23 AC-3: the chosen photo is still shown after a reload', async ({ page, api, made }) => {
  const profile = new ProfilePage(page);
  await profile.signInAndOpen({ api, made });
  await profile.choosePhoto(await buildBrowserPhoto(page, PhotoFormat.Png));
  const photoId = await waitForStoredPhotoId({ page, api, made });
  await page.reload();

  await profile.expectShowsPhoto(photoId);
});

for (const other of buildOtherTypeFiles()) {
  test(`F-23 AC-3: ${other.name} shows the reason at the photo and is not sent`, async ({
    page,
    api,
    made,
  }) => {
    const names = buildPersonName(buildLetterToken());
    const profile = new ProfilePage(page);
    await profile.signInAndOpen({ api, made }, { role: AccountRole.Customer, ...names });
    const requests = recordApiRequests(page);
    await profile.choosePhoto(other.file);

    await expect(profile.locateAlert(PROFILE_TEXT.photoWrongType)).toBeVisible();
    await expect(profile.locateText(buildInitials(names))).toBeVisible();
    expect(requests.filter(request => request.method === 'PUT')).toEqual([]);
  });
}

test(`F-23 AC-3: a photo of exactly ${PHOTO_LIMIT_BYTES} bytes is accepted`, async ({
  page,
  api,
  made,
}) => {
  const names = buildPersonName(buildLetterToken());
  const profile = new ProfilePage(page);
  await profile.signInAndOpen({ api, made }, { role: AccountRole.Customer, ...names });
  const file = buildPngOfSize(PHOTO_LIMIT_BYTES);
  expect(file.buffer.length).toBe(PHOTO_LIMIT_BYTES);
  await profile.choosePhoto(file);

  await expect(profile.locateText(buildInitials(names))).toHaveCount(0);
  await expect(profile.locateAlert(buildQueueErrorText())).toHaveCount(0);
});

test(`F-23 AC-3: a photo of ${PHOTO_LIMIT_BYTES + 1} bytes shows the reason with the limit and is not sent`, async ({
  page,
  api,
  made,
}) => {
  const names = buildPersonName(buildLetterToken());
  const profile = new ProfilePage(page);
  await profile.signInAndOpen({ api, made }, { role: AccountRole.Customer, ...names });
  const requests = recordApiRequests(page);
  const file = buildPngOfSize(PHOTO_LIMIT_BYTES + 1);
  expect(file.buffer.length).toBe(PHOTO_LIMIT_BYTES + 1);
  await profile.choosePhoto(file);

  await expect(profile.locateAlert(buildQueueErrorText())).toBeVisible();
  await expect(profile.locateText(buildInitials(names))).toBeVisible();
  expect(requests.filter(request => request.method === 'PUT')).toEqual([]);
});
