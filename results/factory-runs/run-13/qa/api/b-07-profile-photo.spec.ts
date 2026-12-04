import { AccountRole } from '../support/accounts.ts';
import { expect, test } from '../support/fixtures.ts';
import { HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import {
  buildOtherBytes,
  buildPhoto,
  OtherKind,
  PhotoFormat,
  PhotoSize,
  readPhoto,
} from '../support/photos.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import {
  sendProfilePhotoRetrying,
  createSignedInUser,
  readProfile,
  readProfileBody,
  replaceProfilePhoto,
  sendProfilePhoto,
  sendProfileRead,
} from '../support/profile.ts';

const MAX_PHOTO_BYTES = PRODUCT_CONFIG.photos.maxUploadBytes;

for (const format of Object.values(PhotoFormat)) {
  test(`B-07 AC-3: a ${format} photo is stored as the own photo and served @BKG-AUTH-001`, async ({
    api,
    made,
  }) => {
    const owner = await createSignedInUser(api, made, AccountRole.Customer);
    const photo = buildPhoto(format);

    const profile = await replaceProfilePhoto(api, owner, photo);

    expect(profile.id).toBe(owner.user.id);
    const stored = profile.photo;
    expect(stored?.id).toMatch(/\S/);
    expect((await readProfile(api, owner.token)).photo?.id).toBe(stored?.id);
    const served = await readPhoto(api, stored?.id ?? '', PhotoSize.Large);
    expect(served.status()).toBe(HttpStatus.Ok);
    expect(served.headers()['content-type']).toBe(format);
  });
}

for (const role of [AccountRole.Receptionist, AccountRole.Admin]) {
  test(`B-07 AC-3: a ${role} replaces the own photo`, async ({ api, made }) => {
    const owner = await createSignedInUser(api, made, role);

    const profile = await replaceProfilePhoto(api, owner, buildPhoto(PhotoFormat.Png));

    expect(profile.role).toBe(role);
    expect(profile.photo?.id).toMatch(/\S/);
    const read = await sendProfileRead(api, owner.token);
    expect(read.status()).toBe(HttpStatus.Ok);
    expect((await readProfileBody(read)).photo?.id).toBe(profile.photo?.id);
  });
}

for (const size of Object.values(PhotoSize)) {
  test(`B-07 AC-3: after a replacement the former photo's ${size} rendition is answered 404`, async ({
    api,
    made,
  }) => {
    const owner = await createSignedInUser(api, made, AccountRole.Customer);
    const former = await replaceProfilePhoto(api, owner, buildPhoto(PhotoFormat.Png));
    const formerId = former.photo?.id ?? '';
    expect((await readPhoto(api, formerId, size)).status()).toBe(HttpStatus.Ok);

    const current = await replaceProfilePhoto(api, owner, buildPhoto(PhotoFormat.Jpeg));

    expect(current.photo?.id).not.toBe(formerId);
    expect((await readPhoto(api, formerId, size)).status()).toBe(HttpStatus.NotFound);
  });
}

test('B-07 AC-3: after a replacement the new photo is the one served and named by the profile', async ({
  api,
  made,
}) => {
  const owner = await createSignedInUser(api, made, AccountRole.Customer);
  await replaceProfilePhoto(api, owner, buildPhoto(PhotoFormat.Png));

  const current = await replaceProfilePhoto(api, owner, buildPhoto(PhotoFormat.Jpeg));

  const currentId = current.photo?.id ?? '';
  expect((await readProfile(api, owner.token)).photo?.id).toBe(currentId);
  expect((await readPhoto(api, currentId, PhotoSize.Large)).status()).toBe(HttpStatus.Ok);
});

test('B-07 AC-3: the type is judged by the content, whatever Content-Type says', async ({
  api,
  made,
}) => {
  const owner = await createSignedInUser(api, made, AccountRole.Customer);
  const photo = buildPhoto(PhotoFormat.Png);

  const response = await sendProfilePhoto(api, photo.bytes, {
    token: owner.token,
    contentType: 'application/octet-stream',
  });

  expect(response.status()).toBe(HttpStatus.Ok);
  const profile = await readProfileBody(response);
  owner.made.photoIds.push(profile.photo?.id ?? '');
  expect(profile.photo?.id).toMatch(/\S/);
});

for (const kind of Object.values(OtherKind)) {
  test(`B-07 AC-3: ${kind} bytes sent as image/png are answered 422 with the field photo`, async ({
    api,
    made,
  }) => {
    const owner = await createSignedInUser(api, made, AccountRole.Customer);

    const response = await sendProfilePhoto(api, buildOtherBytes(kind), {
      token: owner.token,
      format: PhotoFormat.Png,
    });

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(response))).toContain('photo');
    expect((await readProfile(api, owner.token)).photo).toBeUndefined();
  });
}

test('B-07 AC-3: a refused photo leaves the former photo in place', async ({ api, made }) => {
  const owner = await createSignedInUser(api, made, AccountRole.Customer);
  const former = await replaceProfilePhoto(api, owner, buildPhoto(PhotoFormat.Png));

  const response = await sendProfilePhoto(api, buildOtherBytes(OtherKind.Pdf), {
    token: owner.token,
    format: PhotoFormat.Png,
  });

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect((await readProfile(api, owner.token)).photo?.id).toBe(former.photo?.id);
  expect((await readPhoto(api, former.photo?.id ?? '', PhotoSize.Large)).status()).toBe(
    HttpStatus.Ok
  );
});

test('B-07 AC-3: a photo of exactly photos.maxUploadBytes is accepted', async ({ api, made }) => {
  const owner = await createSignedInUser(api, made, AccountRole.Customer);
  const photo = buildPhoto(PhotoFormat.Jpeg, { totalBytes: MAX_PHOTO_BYTES });
  expect(photo.bytes.length).toBe(MAX_PHOTO_BYTES);

  const profile = await replaceProfilePhoto(api, owner, photo);

  expect(profile.photo?.id).toMatch(/\S/);
  const served = await readPhoto(api, profile.photo?.id ?? '', PhotoSize.Large);
  expect(served.status()).toBe(HttpStatus.Ok);
});

test('B-07 AC-3: a photo one byte over photos.maxUploadBytes is answered 413 and the former one stays', async ({
  api,
  made,
}) => {
  const owner = await createSignedInUser(api, made, AccountRole.Customer);
  const former = await replaceProfilePhoto(api, owner, buildPhoto(PhotoFormat.Png));
  const photo = buildPhoto(PhotoFormat.Png, { totalBytes: MAX_PHOTO_BYTES + 1 });
  expect(photo.bytes.length).toBe(MAX_PHOTO_BYTES + 1);

  const attempt = await sendProfilePhotoRetrying(photo.bytes, {
    token: owner.token,
    format: PhotoFormat.Png,
  });

  expect(attempt.dropped, 'an attempt got the answer').toBeUndefined();
  expect(attempt.status).toBe(HttpStatus.PayloadTooLarge);
  expect(attempt.problem?.status).toBe(HttpStatus.PayloadTooLarge);
  const read = await sendProfileRead(api, owner.token);
  expect(read.status()).toBe(HttpStatus.Ok);
  expect((await readProfileBody(read)).photo?.id).toBe(former.photo?.id);
});

test('B-07 AC-3: PUT /me/photo without a session is answered 401', async ({ api }) => {
  const response = await sendProfilePhoto(api, buildPhoto(PhotoFormat.Png).bytes, {});

  expect(response.status()).toBe(HttpStatus.Unauthorized);
  expect((await readProblem(response)).status).toBe(HttpStatus.Unauthorized);
});

test('B-07 AC-3: a photo replaces the own photo only @BKG-AUTH-001', async ({ api, made }) => {
  const actor = await createSignedInUser(api, made, AccountRole.Customer);
  const other = await createSignedInUser(api, made, AccountRole.Customer);

  const replaced = await replaceProfilePhoto(api, actor, buildPhoto(PhotoFormat.Png));

  expect(replaced.photo?.id).toMatch(/\S/);
  const read = await sendProfileRead(api, other.token);
  expect(read.status()).toBe(HttpStatus.Ok);
  expect((await readProfileBody(read)).photo).toBeUndefined();
});
