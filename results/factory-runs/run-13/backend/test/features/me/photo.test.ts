// B-07 AC-3: PUT /me/photo — the photo of the own account, replaced.
import type { FastifyInstance } from 'fastify';
import { describe, expect, it } from 'vitest';
import { ImageType } from '../../../src/core/photo-bytes.ts';
import type { Photo } from '../../../src/core/photo-schema.ts';
import { PRODUCT_CONFIG } from '../../../src/core/product.config.ts';
import { Role } from '../../../src/core/security.ts';
import { bearer, createSignedInUser, readProblemFields, testApp } from '../../support/app.ts';
import {
  BUILDERS,
  buildJpeg,
  buildPng,
  buildWebp,
  isMetadataLeft,
  PICTURE,
  sendPhoto,
} from '../../support/photos.ts';

const MAX_BYTES = PRODUCT_CONFIG.photos.maxUploadBytes;

/** Sends the bytes as webp unless the headers name another Content-Type: the server judges the content. */
const putPhoto = (app: FastifyInstance, headers: Record<string, string>, bytes?: Buffer) =>
  sendPhoto(app, {
    method: 'PUT',
    url: '/me/photo',
    headers: { 'content-type': ImageType.Webp, ...headers },
    bytes,
  });

const readPhotoOf = async (
  app: FastifyInstance,
  headers: Record<string, string>
): Promise<Photo | undefined> =>
  (await app.inject({ method: 'GET', url: '/me', headers })).json<{ photo?: Photo }>().photo;

const getFile = (app: FastifyInstance, path: string) => app.inject({ method: 'GET', url: path });

describe('PUT /me/photo', () => {
  for (const type of Object.values(ImageType)) {
    it(`B-07 AC-3: a ${type} photo becomes the profile photo, served without its metadata`, async () => {
      const app = await testApp();
      const user = await createSignedInUser(app, Role.Customer);
      const headers = bearer(user.session);
      const original = BUILDERS[type]();
      expect(isMetadataLeft(original)).toBe(true);

      const response = await putPhoto(app, headers, original);

      expect(response.statusCode).toBe(200);
      const profile = response.json<{ id: string; photo: Photo }>();
      expect(profile.id).toBe(user.id);
      expect(profile.photo).toEqual({
        id: profile.photo.id,
        small: `/photos/${profile.photo.id}/small`,
        medium: `/photos/${profile.photo.id}/medium`,
        large: `/photos/${profile.photo.id}/large`,
      });
      expect(await readPhotoOf(app, headers)).toEqual(profile.photo);
      const served = await getFile(app, profile.photo.large);
      expect(served.statusCode).toBe(200);
      expect(served.headers['content-type']).toBe(type);
      expect(served.rawPayload.includes(PICTURE)).toBe(true);
      expect(isMetadataLeft(served.rawPayload)).toBe(false);
    });
  }

  it('B-07 AC-3: a new photo replaces the former one: its paths are 404 and its files are gone', async () => {
    const app = await testApp();
    const user = await createSignedInUser(app, Role.Receptionist);
    const headers = bearer(user.session);
    const first = (await putPhoto(app, headers, buildJpeg())).json<{
      photo: Photo;
    }>().photo;
    const keys = (
      await app.deps.db
        .selectFrom('photo_renditions')
        .select('file_key')
        .where('photo_id', '=', first.id)
        .execute()
    ).map(row => row.file_key);
    expect(keys).toHaveLength(1);
    expect(await app.deps.files.get(keys[0]!)).toBeDefined();

    const second = (await putPhoto(app, headers, buildPng())).json<{
      photo: Photo;
    }>().photo;

    expect(second.id).not.toBe(first.id);
    expect((await getFile(app, first.large)).statusCode).toBe(404);
    expect((await getFile(app, first.small)).statusCode).toBe(404);
    expect(await app.deps.files.get(keys[0]!)).toBeUndefined();
    const served = await getFile(app, second.large);
    expect(served.statusCode).toBe(200);
    expect(served.headers['content-type']).toBe(ImageType.Png);
    expect(await readPhotoOf(app, headers)).toEqual(second);
    const rows = await app.deps.db
      .selectFrom('photos')
      .select('id')
      .where('id', 'in', [first.id, second.id])
      .execute();
    expect(rows.map(row => row.id)).toEqual([second.id]);
  });

  it("B-07 AC-3: a replacement leaves another account's photo as it is @BKG-AUTH-001", async () => {
    const app = await testApp();
    const mine = await createSignedInUser(app, Role.Customer);
    const theirs = await createSignedInUser(app, Role.Customer);
    const theirPhoto = (await putPhoto(app, bearer(theirs.session), buildWebp())).json<{
      photo: Photo;
    }>().photo;

    await putPhoto(app, bearer(mine.session), buildJpeg());
    await putPhoto(app, bearer(mine.session), buildPng());

    expect(await readPhotoOf(app, bearer(theirs.session))).toEqual(theirPhoto);
    expect((await getFile(app, theirPhoto.large)).statusCode).toBe(200);
  });

  it('B-07 AC-3: bytes that are no photo are 422 at the field photo whatever Content-Type says, and the photo stays', async () => {
    const app = await testApp();
    const user = await createSignedInUser(app, Role.Customer);
    const headers = bearer(user.session);
    const kept = (await putPhoto(app, headers, buildWebp())).json<{ photo: Photo }>().photo;
    const notPhotos = [
      Buffer.from('<html>not a picture</html>'),
      Buffer.from('GIF89a-a-type-the-product-does-not-take'),
    ];

    for (const bytes of notPhotos) {
      for (const contentType of ['image/jpeg', 'application/json', 'text/plain']) {
        const response = await putPhoto(app, { ...headers, 'content-type': contentType }, bytes);
        expect(response.statusCode).toBe(422);
        expect(readProblemFields(response)).toEqual(['photo']);
        expect(response.headers['content-type']).toContain('application/problem+json');
      }
    }
    const empty = await putPhoto(app, headers);

    expect(empty.statusCode).toBe(422);
    expect(readProblemFields(empty)).toEqual(['photo']);
    expect(await readPhotoOf(app, headers)).toEqual(kept);
    expect((await getFile(app, kept.large)).statusCode).toBe(200);
  });

  it('B-07 AC-3: exactly photos.maxUploadBytes is accepted, one byte more is 413 and keeps the photo', async () => {
    const app = await testApp();
    const user = await createSignedInUser(app, Role.Customer);
    const headers = bearer(user.session);
    const kept = (await putPhoto(app, headers, buildWebp())).json<{ photo: Photo }>().photo;

    const refused = await putPhoto(app, headers, buildJpeg(MAX_BYTES - buildJpeg().length + 1));
    const accepted = await putPhoto(app, headers, buildJpeg(MAX_BYTES - buildJpeg().length));

    expect(refused.statusCode).toBe(413);
    expect(refused.json<{ status: number }>().status).toBe(413);
    expect(accepted.statusCode).toBe(200);
    expect((await getFile(app, kept.large)).statusCode).toBe(404);
  });

  it('B-07 AC-3: without a session it is 401 and the account has no photo', async () => {
    const app = await testApp();
    const user = await createSignedInUser(app, Role.Customer);

    const response = await putPhoto(app, {}, buildWebp());

    expect(response.statusCode).toBe(401);
    expect(await readPhotoOf(app, bearer(user.session))).toBeUndefined();
  });

  it('B-07 AC-3: two replacements at once leave exactly one photo, the one the profile names @BKG-AUTH-001', async () => {
    const app = await testApp();
    const user = await createSignedInUser(app, Role.Customer);
    const headers = bearer(user.session);
    const initial = (await putPhoto(app, headers, buildWebp())).json<{ photo: Photo }>().photo;

    const answers = await Promise.all([
      putPhoto(app, headers, buildJpeg()),
      putPhoto(app, headers, buildPng()),
    ]);

    expect(answers.map(answer => answer.statusCode)).toEqual([200, 200]);
    const named = answers.map(answer => answer.json<{ photo: Photo }>().photo);
    const current = await readPhotoOf(app, headers);
    // Whichever took the account's row second is the photo it keeps; each removed what it replaced.
    expect(named.map(photo => photo.id)).toContain(current?.id);
    const served = await Promise.all([initial, ...named].map(photo => getFile(app, photo.large)));
    expect(served.filter(file => file.statusCode === 200)).toHaveLength(1);
    expect((await getFile(app, current!.large)).statusCode).toBe(200);
    const stored = await app.deps.db
      .selectFrom('photos')
      .select('id')
      .where('id', 'in', [initial.id, ...named.map(photo => photo.id)])
      .execute();
    expect(stored.map(row => row.id)).toEqual([current!.id]);
  });
});
