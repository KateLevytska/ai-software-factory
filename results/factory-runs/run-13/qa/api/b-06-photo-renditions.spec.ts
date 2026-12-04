import { generateUnknownId } from '../support/accounts.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/photos.ts';
import { listProblemFields, readProblem, HttpStatus } from '../support/http.ts';
import {
  buildPhoto,
  createPhoto,
  createRendition,
  PHOTO_WIDTHS,
  PhotoFormat,
  PhotoSize,
  readPhoto,
  readPngWidth,
  sendRendition,
} from '../support/photos.ts';

const STORED_SIZES = [PhotoSize.Small, PhotoSize.Medium] as const;

for (const size of STORED_SIZES) {
  test(`B-06 AC-4: the ${size} rendition is stored and served instead of the large one @BKG-RES-003`, async ({
    api,
    admin,
  }) => {
    const paths = await createPhoto(
      api,
      admin,
      buildPhoto(PhotoFormat.Png, { width: PHOTO_WIDTHS.large })
    );
    const rendition = buildPhoto(PhotoFormat.Png, { width: PHOTO_WIDTHS[size] });

    const response = await sendRendition(
      api,
      { photoId: paths.id, size },
      { bytes: rendition.bytes, token: admin.token, format: rendition.format }
    );

    expect(response.status()).toBe(HttpStatus.NoContent);
    const served = await readPhoto(api, paths.id, size);
    expect(served.status()).toBe(HttpStatus.Ok);
    expect(readPngWidth(await served.body())).toBe(PHOTO_WIDTHS[size]);
  });

  test(`B-06 AC-4: the ${size} rendition does not change the other sizes`, async ({
    api,
    admin,
  }) => {
    const paths = await createPhoto(
      api,
      admin,
      buildPhoto(PhotoFormat.Png, { width: PHOTO_WIDTHS.large })
    );
    await createRendition(
      api,
      { photoId: paths.id, size, token: admin.token },
      buildPhoto(PhotoFormat.Png, { width: PHOTO_WIDTHS[size] })
    );

    const large = await readPhoto(api, paths.id, PhotoSize.Large);

    expect(large.status()).toBe(HttpStatus.Ok);
    expect(readPngWidth(await large.body())).toBe(PHOTO_WIDTHS.large);
  });
}

test('B-06 AC-4: both renditions are kept, each in its own size', async ({ api, admin }) => {
  const paths = await createPhoto(
    api,
    admin,
    buildPhoto(PhotoFormat.Png, { width: PHOTO_WIDTHS.large })
  );
  for (const size of STORED_SIZES)
    await createRendition(
      api,
      { photoId: paths.id, size, token: admin.token },
      buildPhoto(PhotoFormat.Png, { width: PHOTO_WIDTHS[size] })
    );

  const small = await readPhoto(api, paths.id, PhotoSize.Small);
  const medium = await readPhoto(api, paths.id, PhotoSize.Medium);

  expect(small.status()).toBe(HttpStatus.Ok);
  expect(medium.status()).toBe(HttpStatus.Ok);
  expect(readPngWidth(await small.body())).toBe(PHOTO_WIDTHS.small);
  expect(readPngWidth(await medium.body())).toBe(PHOTO_WIDTHS.medium);
});

for (const size of STORED_SIZES) {
  test(`B-06 AC-4: a ${size} rendition not uploaded is answered with the large one`, async ({
    api,
    admin,
  }) => {
    const photo = buildPhoto(PhotoFormat.Png, { width: PHOTO_WIDTHS.large });
    const paths = await createPhoto(api, admin, photo);

    const response = await readPhoto(api, paths.id, size);

    expect(response.status()).toBe(HttpStatus.Ok);
    const served = await response.body();
    expect(readPngWidth(served)).toBe(PHOTO_WIDTHS.large);
    expect(served.equals(photo.bytes)).toBe(true);
  });
}

test('B-06 AC-4: the size large is answered 422 with the field size and the large photo stays', async ({
  api,
  admin,
}) => {
  const paths = await createPhoto(
    api,
    admin,
    buildPhoto(PhotoFormat.Png, { width: PHOTO_WIDTHS.large })
  );
  const other = buildPhoto(PhotoFormat.Png, { width: PHOTO_WIDTHS.small });

  const response = await sendRendition(
    api,
    { photoId: paths.id, size: PhotoSize.Large },
    { bytes: other.bytes, token: admin.token, format: other.format }
  );

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toEqual(['size']);
  const large = await readPhoto(api, paths.id, PhotoSize.Large);
  expect(large.status()).toBe(HttpStatus.Ok);
  expect(readPngWidth(await large.body())).toBe(PHOTO_WIDTHS.large);
});

test('B-06 AC-4: a rendition of an unknown photo is answered 404', async ({ api, admin }) => {
  const rendition = buildPhoto(PhotoFormat.Png, { width: PHOTO_WIDTHS.small });

  const response = await sendRendition(
    api,
    { photoId: generateUnknownId(), size: PhotoSize.Small },
    { bytes: rendition.bytes, token: admin.token, format: rendition.format }
  );

  expect(response.status()).toBe(HttpStatus.NotFound);
  expect((await readProblem(response)).status).toBe(HttpStatus.NotFound);
});
