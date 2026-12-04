import type { APIRequestContext } from '@playwright/test';
import { AccountRole, createTestUser, readSession, type Made } from '../support/accounts.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/photos.ts';
import { readProblem, HttpStatus } from '../support/http.ts';
import {
  buildPhoto,
  createPhoto,
  createRendition,
  PHOTO_WIDTHS,
  PhotoFormat,
  PhotoSize,
  readPhoto,
  readPngWidth,
  sendPhotoCleanup,
  sendPhotoUpload,
  sendRendition,
} from '../support/photos.ts';

enum Sender {
  Nobody = 'nobody',
  Customer = 'customer',
  Receptionist = 'receptionist',
}

const REFUSED = [
  { sender: Sender.Nobody, status: HttpStatus.Unauthorized },
  { sender: Sender.Customer, status: HttpStatus.Forbidden },
  { sender: Sender.Receptionist, status: HttpStatus.Forbidden },
];

async function takeSenderToken(
  api: APIRequestContext,
  made: Made,
  sender: Sender
): Promise<string | undefined> {
  if (sender === Sender.Nobody) return undefined;
  const role = sender === Sender.Customer ? AccountRole.Customer : AccountRole.Receptionist;
  return readSession(await createTestUser(api, made, { role })).accessToken;
}

for (const row of REFUSED) {
  test(`B-06 AC-5: uploading a photo as ${row.sender} is answered ${row.status} @BKG-AUTH-001`, async ({
    api,
    made,
  }) => {
    const photo = buildPhoto(PhotoFormat.Png);
    const token = await takeSenderToken(api, made, row.sender);

    const response = await sendPhotoUpload(api, photo.bytes, { token, format: photo.format });

    expect(response.status()).toBe(row.status);
    expect((await readProblem(response)).status).toBe(row.status);
  });

  test(`B-06 AC-5: a rendition sent as ${row.sender} is answered ${row.status} and changes nothing @BKG-AUTH-001`, async ({
    api,
    made,
    admin,
  }) => {
    const paths = await createPhoto(
      api,
      admin,
      buildPhoto(PhotoFormat.Png, { width: PHOTO_WIDTHS.large })
    );
    const rendition = buildPhoto(PhotoFormat.Png, { width: PHOTO_WIDTHS.small });
    const token = await takeSenderToken(api, made, row.sender);

    const response = await sendRendition(
      api,
      { photoId: paths.id, size: PhotoSize.Small },
      { bytes: rendition.bytes, token, format: rendition.format }
    );

    expect(response.status()).toBe(row.status);
    const small = await readPhoto(api, paths.id, PhotoSize.Small);
    expect(small.status()).toBe(HttpStatus.Ok);
    expect(readPngWidth(await small.body())).toBe(PHOTO_WIDTHS.large);
  });
}

test('B-06 AC-5: a photo is public: it is served to a request with no session', async ({
  api,
  admin,
}) => {
  const paths = await createPhoto(api, admin, buildPhoto(PhotoFormat.Png));

  const response = await readPhoto(api, paths.id, PhotoSize.Large);

  expect(response.status()).toBe(HttpStatus.Ok);
});

test('B-06 AC-5: cleaning up a photo removes it and every path of it is then 404', async ({
  api,
  admin,
}) => {
  const paths = await createPhoto(api, admin, buildPhoto(PhotoFormat.Png));
  for (const size of Object.values(PhotoSize))
    expect((await readPhoto(api, paths.id, size)).status()).toBe(HttpStatus.Ok);

  const cleanup = await sendPhotoCleanup(api, [paths.id]);

  expect(cleanup.status()).toBe(HttpStatus.Ok);
  expect(((await cleanup.json()) as { photos: number }).photos).toBe(1);
  for (const size of Object.values(PhotoSize))
    expect((await readPhoto(api, paths.id, size)).status(), `${size} after cleanup`).toBe(
      HttpStatus.NotFound
    );
});

test('B-06 AC-5: cleaning up a photo removes its renditions too', async ({ api, admin }) => {
  const paths = await createPhoto(
    api,
    admin,
    buildPhoto(PhotoFormat.Png, { width: PHOTO_WIDTHS.large })
  );
  await createRendition(
    api,
    { photoId: paths.id, size: PhotoSize.Small, token: admin.token },
    buildPhoto(PhotoFormat.Png, { width: PHOTO_WIDTHS.small })
  );

  const cleanup = await sendPhotoCleanup(api, [paths.id]);

  expect(cleanup.status()).toBe(HttpStatus.Ok);
  expect((await readPhoto(api, paths.id, PhotoSize.Small)).status()).toBe(HttpStatus.NotFound);
});
