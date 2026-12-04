// B-06 AC-4, AC-5: PUT /admin/photos/{photoId}/renditions/{size} and the files a cleanup removes.
import { randomUUID } from 'node:crypto';
import type { LightMyRequestResponse } from 'fastify';
import { describe, expect, it } from 'vitest';
import { PhotoSize } from '../../../src/core/db-schema.ts';
import { ImageType } from '../../../src/core/photo-bytes.ts';
import { PRODUCT_CONFIG } from '../../../src/core/product.config.ts';
import { RuleId } from '../../../src/core/rule-id.ts';
import { Role } from '../../../src/core/security.ts';
import {
  bearer,
  createSignedInUser,
  readProblem,
  readProblemFields,
  testApp,
} from '../../support/app.ts';
import { insertHotel, waitUntilBlockedOnRowLock } from '../../support/db.ts';
import {
  buildJpeg,
  buildPng,
  buildWebp,
  createAdminHeaders,
  isMetadataLeft,
  sendPhoto,
  uploadPhoto,
} from '../../support/photos.ts';

type App = Awaited<ReturnType<typeof testApp>>;
type Admin = { authorization: string };

const putRendition = (
  app: App,
  admin: Admin,
  target: { photoId: string; size: string; bytes?: Buffer }
): Promise<LightMyRequestResponse> =>
  sendPhoto(app, {
    method: 'PUT',
    url: `/admin/photos/${target.photoId}/renditions/${target.size}`,
    headers: admin,
    ...(target.bytes ? { bytes: target.bytes } : {}),
  });

const readFile = (app: App, path: string): Promise<LightMyRequestResponse> =>
  app.inject({ method: 'GET', url: path });

describe('PUT /admin/photos/{photoId}/renditions/{size}', () => {
  it('B-06 AC-4: the small and the medium rendition are stored and each is served as its own', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const photo = await uploadPhoto(app, admin, buildWebp());
    const small = buildJpeg();
    const medium = buildPng();

    const smallAnswer = await putRendition(app, admin, {
      photoId: photo.id,
      size: 'small',
      bytes: small,
    });
    const mediumAnswer = await putRendition(app, admin, {
      photoId: photo.id,
      size: 'medium',
      bytes: medium,
    });

    expect(smallAnswer.statusCode).toBe(204);
    expect(mediumAnswer.statusCode).toBe(204);
    const servedSmall = await readFile(app, photo.small);
    const servedMedium = await readFile(app, photo.medium);
    const servedLarge = await readFile(app, photo.large);
    expect(servedSmall.headers['content-type']).toBe(ImageType.Jpeg);
    expect(servedMedium.headers['content-type']).toBe(ImageType.Png);
    expect(servedLarge.headers['content-type']).toBe(ImageType.Webp);
    // The metadata of a rendition goes too.
    expect(isMetadataLeft(servedSmall.rawPayload)).toBe(false);
    expect(isMetadataLeft(servedMedium.rawPayload)).toBe(false);
    expect(servedSmall.rawPayload.equals(servedMedium.rawPayload)).toBe(false);
  });

  it('B-06 AC-4: a rendition that was not uploaded is answered with the large one', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const photo = await uploadPhoto(app, admin, buildPng());
    await putRendition(app, admin, { photoId: photo.id, size: 'small', bytes: buildJpeg() });

    const medium = await readFile(app, photo.medium);
    const large = await readFile(app, photo.large);

    expect(medium.statusCode).toBe(200);
    expect(medium.headers['content-type']).toBe(ImageType.Png);
    expect(medium.rawPayload.equals(large.rawPayload)).toBe(true);
  });

  it('B-06 AC-4: a second rendition of a size replaces the first', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const photo = await uploadPhoto(app, admin);
    await putRendition(app, admin, { photoId: photo.id, size: 'small', bytes: buildJpeg() });

    await putRendition(app, admin, { photoId: photo.id, size: 'small', bytes: buildPng() });

    expect((await readFile(app, photo.small)).headers['content-type']).toBe(ImageType.Png);
  });

  it('B-06 AC-4: the size large is 422 at the field size, as the upload of a photo is the large one', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const photo = await uploadPhoto(app, admin);

    const response = await putRendition(app, admin, {
      photoId: photo.id,
      size: 'large',
      bytes: buildJpeg(),
    });

    expect(response.statusCode).toBe(422);
    expect(readProblemFields(response)).toEqual(['size']);
  });

  it('B-06 AC-4: a size that is none of the three is 422 at the field size', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const photo = await uploadPhoto(app, admin);

    const put = await putRendition(app, admin, {
      photoId: photo.id,
      size: 'huge',
      bytes: buildJpeg(),
    });
    const get = await readFile(app, `/photos/${photo.id}/huge`);

    expect(put.statusCode).toBe(422);
    expect(get.statusCode).toBe(422);
    expect(readProblemFields(get)).toEqual(['size']);
  });

  it('B-06 AC-4: an unknown photo is 404, also when its id is no uuid', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);

    const unknown = await putRendition(app, admin, {
      photoId: randomUUID(),
      size: 'small',
      bytes: buildJpeg(),
    });
    const malformed = await putRendition(app, admin, {
      photoId: 'nothing',
      size: 'small',
      bytes: buildJpeg(),
    });

    expect(unknown.statusCode).toBe(404);
    expect(malformed.statusCode).toBe(404);
  });

  it('B-06 AC-4: bytes of another type are 422 at the field photo and the rendition stays as it was', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const photo = await uploadPhoto(app, admin, buildPng());

    const response = await putRendition(app, admin, {
      photoId: photo.id,
      size: 'small',
      bytes: Buffer.from('plain text'),
    });

    expect(response.statusCode).toBe(422);
    expect(readProblemFields(response)).toEqual(['photo']);
    expect((await readFile(app, photo.small)).headers['content-type']).toBe(ImageType.Png);
  });

  it('B-06 AC-4: more than photos.maxUploadBytes is 413', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const photo = await uploadPhoto(app, admin);

    const response = await putRendition(app, admin, {
      photoId: photo.id,
      size: 'small',
      bytes: Buffer.alloc(PRODUCT_CONFIG.photos.maxUploadBytes + 1, 1),
    });

    expect(response.statusCode).toBe(413);
  });

  it('B-06 AC-5: a rendition without a session is 401, as a customer or a receptionist 403 @BKG-AUTH-001', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const photo = await uploadPhoto(app, admin);
    const target = { photoId: photo.id, size: 'small' };

    const anonymous = await putRendition(app, {} as Admin, { ...target, bytes: buildJpeg() });
    const answers = [];
    for (const role of [Role.Customer, Role.Receptionist]) {
      const { session } = await createSignedInUser(app, role);
      answers.push(await putRendition(app, bearer(session), { ...target, bytes: buildJpeg() }));
    }

    expect(anonymous.statusCode).toBe(401);
    expect(answers.map(answer => answer.statusCode)).toEqual([403, 403]);
    // Nothing was stored by any of them: the small one is still the large.
    const small = await readFile(app, photo.small);
    const large = await readFile(app, photo.large);
    expect(small.rawPayload.equals(large.rawPayload)).toBe(true);
  });

  it('B-06 AC-4: a photo that a hotel has is 409 naming the rule, and nothing is stored @BKG-RES-003', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const photo = await uploadPhoto(app, admin, buildPng());
    const hotel = await insertHotel(app.deps.db, { name: 'QA Hotel of a photo' });
    await app.deps.db
      .updateTable('photos')
      .set({ hotel_id: hotel.id, position: 0 })
      .where('id', '=', photo.id)
      .execute();

    const response = await putRendition(app, admin, {
      photoId: photo.id,
      size: 'small',
      bytes: buildJpeg(),
    });

    expect(response.statusCode).toBe(409);
    expect(readProblem(response).rule).toBe(RuleId.BkgRes003);
    const renditions = await app.deps.db
      .selectFrom('photo_renditions')
      .select('size')
      .where('photo_id', '=', photo.id)
      .execute();
    expect(renditions.map(row => row.size)).toEqual([PhotoSize.Large]);
  });

  it('B-06 AC-4: a rendition sent while a save gives the photo to a hotel waits for it and is 409 @BKG-RES-003', async () => {
    const app = await testApp();
    const { db } = app.deps;
    const admin = await createAdminHeaders(app);
    const photo = await uploadPhoto(app, admin, buildPng());
    const hotel = await insertHotel(db, { name: 'QA Hotel of a race' });
    let pending: Promise<LightMyRequestResponse> | undefined;

    // The save holds the photo's row; the request arrives, stands at the lock, and only then the save commits.
    await db.transaction().execute(async trx => {
      await trx.selectFrom('photos').select('id').where('id', '=', photo.id).forUpdate().execute();
      pending = putRendition(app, admin, { photoId: photo.id, size: 'small', bytes: buildJpeg() });
      await waitUntilBlockedOnRowLock(db);
      await trx
        .updateTable('photos')
        .set({ hotel_id: hotel.id, position: 0 })
        .where('id', '=', photo.id)
        .execute();
    });

    const response = await pending;
    expect(response?.statusCode).toBe(409);
    expect(readProblem(response as LightMyRequestResponse).rule).toBe(RuleId.BkgRes003);
    expect((await readFile(app, photo.small)).headers['content-type']).toBe(ImageType.Png);
  });

  it('B-06 AC-4: two renditions of one size sent together leave one file and the row that describes it', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const photo = await uploadPhoto(app, admin);
    const target = { photoId: photo.id, size: 'small' };
    const shorter = buildJpeg();
    const longer = buildJpeg(500);

    const answers = await Promise.all([
      putRendition(app, admin, { ...target, bytes: shorter }),
      putRendition(app, admin, { ...target, bytes: longer }),
    ]);

    expect(answers.map(answer => answer.statusCode)).toEqual([204, 204]);
    const row = await app.deps.db
      .selectFrom('photo_renditions')
      .select('bytes')
      .where('photo_id', '=', photo.id)
      .where('size', '=', PhotoSize.Small)
      .executeTakeFirstOrThrow();
    const served = (await readFile(app, photo.small)).rawPayload;
    expect(served.length).toBe(row.bytes);
  });

  it('B-06 AC-4: the browser may send the rendition: the sendPreflight of PUT is allowed for its origin only', async () => {
    const app = await testApp();
    const url = `/admin/photos/${randomUUID()}/renditions/small`;
    const sendPreflight = (origin: string) =>
      app.inject({
        method: 'OPTIONS',
        url,
        headers: {
          origin,
          'access-control-request-method': 'PUT',
          'access-control-request-headers': 'authorization,content-type',
        },
      });

    const allowed = await sendPreflight(app.deps.config.corsOrigin);
    const refused = await sendPreflight('https://elsewhere.example');

    expect(allowed.headers['access-control-allow-origin']).toBe(app.deps.config.corsOrigin);
    expect(allowed.headers['access-control-allow-methods']).toContain('PUT');
    // The answer names the configured origin only: a browser on another one is refused by the mismatch.
    expect(refused.headers['access-control-allow-origin']).toBe(app.deps.config.corsOrigin);
    expect(refused.headers['access-control-allow-origin']).not.toBe('https://elsewhere.example');
  });
});

describe('POST /test/cleanup of a photo', () => {
  it('B-06 AC-5: removes its files and its path is then 404', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const photo = await uploadPhoto(app, admin);
    await putRendition(app, admin, { photoId: photo.id, size: 'small', bytes: buildJpeg() });
    const keys = (
      await app.deps.db
        .selectFrom('photo_renditions')
        .select('file_key')
        .where('photo_id', '=', photo.id)
        .execute()
    ).map(row => row.file_key);
    expect(keys).toHaveLength(2);
    for (const key of keys) expect(await app.deps.files.get(key)).toBeDefined();

    const cleanup = await app.inject({
      method: 'POST',
      url: '/test/cleanup',
      payload: { photoIds: [photo.id] },
    });

    expect(cleanup.statusCode).toBe(200);
    expect(cleanup.json<{ photos: number }>().photos).toBe(1);
    for (const key of keys) expect(await app.deps.files.get(key)).toBeUndefined();
    for (const path of [photo.small, photo.medium, photo.large])
      expect((await readFile(app, path)).statusCode).toBe(404);
  });

  it('B-06 AC-5: the sweep removes the files of the photos of test hotels', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const photo = await uploadPhoto(app, admin);
    const hotel = await insertHotel(app.deps.db, { name: 'QA Hotel with a photo' });
    await app.deps.db
      .updateTable('photos')
      .set({ hotel_id: hotel.id, position: 0 })
      .where('id', '=', photo.id)
      .execute();
    expect((await readFile(app, photo.large)).statusCode).toBe(200);

    const sweep = await app.inject({ method: 'POST', url: '/test/sweep' });

    expect(sweep.statusCode).toBe(200);
    expect((await readFile(app, photo.large)).statusCode).toBe(404);
  });
});
