import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/photos.ts';
import { listProblemFields, readProblem, HttpStatus } from '../support/http.ts';
import {
  buildOtherBytes,
  buildPhoto,
  createPhoto,
  createRendition,
  hasText,
  OtherKind,
  PHOTO_WIDTHS,
  PhotoFormat,
  PhotoSize,
  readPhoto,
  readStoredPhoto,
  sendPhotoUpload,
} from '../support/photos.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';

const MAX_BYTES = PRODUCT_CONFIG.photos.maxUploadBytes;
const CACHE_CONTROL = PRODUCT_CONFIG.performance.mediaCacheControl;
const ACCEPTED_FORMATS = Object.values(PhotoFormat);

for (const format of ACCEPTED_FORMATS) {
  test(`B-06 AC-1: a ${format} photo is stored and answered 201 with its paths @BKG-RES-003`, async ({
    api,
    admin,
  }) => {
    const photo = buildPhoto(format);

    const response = await sendPhotoUpload(api, photo.bytes, { token: admin.token, format });

    expect(response.status()).toBe(HttpStatus.Created);
    const paths = await readStoredPhoto(response, admin.made);
    expect(paths.id).toMatch(/\S/);
    for (const size of Object.values(PhotoSize))
      expect(paths[size], `path of ${size}`).toContain(`/photos/${paths.id}/${size}`);
  });

  test(`B-06 AC-1: the large ${format} photo is served with the media Cache-Control`, async ({
    api,
    admin,
  }) => {
    const paths = await createPhoto(api, admin, buildPhoto(format));

    const response = await readPhoto(api, paths.id, PhotoSize.Large);

    expect(response.status()).toBe(HttpStatus.Ok);
    expect(response.headers()['cache-control']).toBe(CACHE_CONTROL);
    expect(response.headers()['content-type']).toBe(format);
  });

  test(`B-06 AC-1: the large ${format} photo is served with the bytes uploaded`, async ({
    api,
    admin,
  }) => {
    const photo = buildPhoto(format);
    const paths = await createPhoto(api, admin, photo);

    const response = await readPhoto(api, paths.id, PhotoSize.Large);

    expect(response.status()).toBe(HttpStatus.Ok);
    expect((await response.body()).equals(photo.bytes)).toBe(true);
  });
}

test('B-06 AC-1: a rendition that was uploaded is served with the media Cache-Control', async ({
  api,
  admin,
}) => {
  const paths = await createPhoto(api, admin, buildPhoto(PhotoFormat.Png));
  await createRendition(
    api,
    { photoId: paths.id, size: PhotoSize.Small, token: admin.token },
    buildPhoto(PhotoFormat.Png, { width: PHOTO_WIDTHS.small })
  );

  const response = await readPhoto(api, paths.id, PhotoSize.Small);

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(response.headers()['cache-control']).toBe(CACHE_CONTROL);
});

test('B-06 AC-1: the paths in the answer lead to the photo', async ({ api, admin }) => {
  const photo = buildPhoto(PhotoFormat.Png);
  const paths = await createPhoto(api, admin, photo);

  const response = await api.get(paths.large);

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(await response.body()).toHaveLength(photo.bytes.length);
});

for (const kind of Object.values(OtherKind)) {
  test(`B-06 AC-2: ${kind} bytes called image/jpeg are answered 422 with the field photo @BKG-RES-003`, async ({
    api,
    admin,
  }) => {
    const response = await sendPhotoUpload(api, buildOtherBytes(kind), {
      token: admin.token,
      contentType: PhotoFormat.Jpeg,
    });

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(response))).toEqual(['photo']);
  });
}

test('B-06 AC-2: a photo is judged by its content, not by the Content-Type it is sent with @BKG-RES-003', async ({
  api,
  admin,
}) => {
  const response = await sendPhotoUpload(api, buildPhoto(PhotoFormat.Png).bytes, {
    token: admin.token,
    contentType: 'application/octet-stream',
  });

  expect(response.status()).toBe(HttpStatus.Created);
  const paths = await readStoredPhoto(response, admin.made);
  expect(paths.large).toContain(`/photos/${paths.id}/${PhotoSize.Large}`);
});

test('B-06 AC-2: a file of exactly photos.maxUploadBytes is accepted @BKG-RES-003', async ({
  api,
  admin,
}) => {
  const photo = buildPhoto(PhotoFormat.Png, { totalBytes: MAX_BYTES });
  expect(photo.bytes.length).toBe(MAX_BYTES);

  const response = await sendPhotoUpload(api, photo.bytes, {
    token: admin.token,
    format: photo.format,
  });

  expect(response.status()).toBe(HttpStatus.Created);
  const paths = await readStoredPhoto(response, admin.made);
  expect(paths.large).toContain(`/photos/${paths.id}/${PhotoSize.Large}`);
});

test('B-06 AC-2: a file one byte over photos.maxUploadBytes is answered 413 @BKG-RES-003', async ({
  api,
  admin,
}) => {
  const photo = buildPhoto(PhotoFormat.Png, { totalBytes: MAX_BYTES + 1 });
  expect(photo.bytes.length).toBe(MAX_BYTES + 1);

  const response = await sendPhotoUpload(api, photo.bytes, {
    token: admin.token,
    format: photo.format,
  });

  expect(response.status()).toBe(HttpStatus.PayloadTooLarge);
  expect((await readProblem(response)).status).toBe(HttpStatus.PayloadTooLarge);
});

for (const format of ACCEPTED_FORMATS) {
  test(`B-06 AC-3: the served ${format} photo holds no EXIF and no XMP of the uploaded file`, async ({
    api,
    admin,
  }) => {
    const photo = buildPhoto(format, { withMetadata: true });
    for (const text of photo.metadata) expect(hasText(photo.bytes, text)).toBe(true);
    const paths = await createPhoto(api, admin, photo);

    const response = await readPhoto(api, paths.id, PhotoSize.Large);

    expect(response.status()).toBe(HttpStatus.Ok);
    const served = await response.body();
    expect(served.length).toBeGreaterThan(0);
    for (const text of photo.metadata) expect(hasText(served, text)).toBe(false);
  });
}

test('B-06 AC-3: a rendition holds no EXIF and no XMP of the uploaded file either', async ({
  api,
  admin,
}) => {
  const paths = await createPhoto(api, admin, buildPhoto(PhotoFormat.Jpeg));
  const rendition = buildPhoto(PhotoFormat.Jpeg, { withMetadata: true });
  expect(rendition.metadata).toHaveLength(2);
  await createRendition(
    api,
    { photoId: paths.id, size: PhotoSize.Medium, token: admin.token },
    rendition
  );

  const response = await readPhoto(api, paths.id, PhotoSize.Medium);

  expect(response.status()).toBe(HttpStatus.Ok);
  const served = await response.body();
  expect(served.length).toBeGreaterThan(0);
  for (const text of rendition.metadata) expect(hasText(served, text)).toBe(false);
});
