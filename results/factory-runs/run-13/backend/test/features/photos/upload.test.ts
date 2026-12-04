// B-06 AC-1, AC-2, AC-3, AC-5: POST /admin/photos and GET /photos/{photoId}/{size}.
import { describe, expect, it } from 'vitest';
import { ImageType } from '../../../src/core/photo-bytes.ts';
import { PRODUCT_CONFIG } from '../../../src/core/product.config.ts';
import { Role } from '../../../src/core/security.ts';
import {
  bearer,
  createSignedInUser,
  readProblem,
  readProblemFields,
  testApp,
} from '../../support/app.ts';
import {
  BUILDERS,
  buildJpeg,
  buildPng,
  buildWebp,
  createAdminHeaders,
  isMetadataLeft,
  PICTURE,
  sendPhoto,
  uploadPhoto,
  WEBP_METADATA_FLAGS,
} from '../../support/photos.ts';

const FORMATS = Object.values(ImageType);
const MAX_BYTES = PRODUCT_CONFIG.photos.maxUploadBytes;
/** Where the flags of a WebP's extended header are: after 'RIFF', the size, 'WEBP', the chunk's name and size. */
const WEBP_FLAGS_AT = 20;

describe('POST /admin/photos and GET /photos/{photoId}/{size}', () => {
  for (const type of FORMATS) {
    it(`B-06 AC-1: a ${type} photo is stored and served by its paths with the media cache header`, async () => {
      const app = await testApp();
      const admin = await createAdminHeaders(app);

      const response = await sendPhoto(app, {
        method: 'POST',
        url: '/admin/photos',
        headers: { ...admin, 'content-type': type },
        bytes: BUILDERS[type](),
      });

      expect(response.statusCode).toBe(201);
      const photo = response.json<{ id: string; small: string; medium: string; large: string }>();
      expect(photo).toEqual({
        id: photo.id,
        small: `/photos/${photo.id}/small`,
        medium: `/photos/${photo.id}/medium`,
        large: `/photos/${photo.id}/large`,
      });
      // Served to anyone: no session is sent.
      const served = await app.inject({ method: 'GET', url: photo.large });
      expect(served.statusCode).toBe(200);
      expect(served.headers['content-type']).toBe(type);
      expect(served.headers['cache-control']).toBe(PRODUCT_CONFIG.performance.mediaCacheControl);
      expect(served.rawPayload.includes(PICTURE)).toBe(true);
    });
  }

  it('B-06 AC-2: bytes that are no photo are 422 at the field photo whatever Content-Type says', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const notPhotos = [
      Buffer.from('<html>not a picture</html>'),
      Buffer.from('GIF89a-a-type-the-product-does-not-take'),
    ];

    for (const bytes of notPhotos) {
      for (const contentType of ['image/jpeg', 'application/json', 'text/plain']) {
        const response = await sendPhoto(app, {
          method: 'POST',
          url: '/admin/photos',
          headers: { ...admin, 'content-type': contentType },
          bytes,
        });
        expect(response.statusCode).toBe(422);
        expect(readProblemFields(response)).toEqual(['photo']);
        expect(response.headers['content-type']).toContain('application/problem+json');
      }
    }
  });

  it('B-06 AC-2: no body, and a picture cut short, are 422 at the field photo', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const cut = [
      buildJpeg().subarray(0, 30),
      buildPng().subarray(0, 40),
      buildWebp().subarray(0, 30),
    ];

    const empty = await sendPhoto(app, { method: 'POST', url: '/admin/photos', headers: admin });
    expect(empty.statusCode).toBe(422);
    expect(readProblemFields(empty)).toEqual(['photo']);
    for (const bytes of cut) {
      const response = await sendPhoto(app, {
        method: 'POST',
        url: '/admin/photos',
        headers: admin,
        bytes,
      });
      expect(response.statusCode).toBe(422);
      expect(readProblemFields(response)).toEqual(['photo']);
    }
  });

  it('B-06 AC-2: the type is the content, not the Content-Type of the request', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);

    const response = await sendPhoto(app, {
      method: 'POST',
      url: '/admin/photos',
      headers: { ...admin, 'content-type': 'application/json' },
      bytes: buildPng(),
    });

    expect(response.statusCode).toBe(201);
    const served = await app.inject({
      method: 'GET',
      url: response.json<{ large: string }>().large,
    });
    expect(served.headers['content-type']).toBe(ImageType.Png);
  });

  it('B-06 AC-2: exactly photos.maxUploadBytes is stored, one byte more is 413', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const atTheLimit = buildJpeg(MAX_BYTES - buildJpeg().length);
    expect(atTheLimit.length).toBe(MAX_BYTES);

    const accepted = await sendPhoto(app, {
      method: 'POST',
      url: '/admin/photos',
      headers: admin,
      bytes: atTheLimit,
    });
    const refused = await sendPhoto(app, {
      method: 'POST',
      url: '/admin/photos',
      headers: admin,
      bytes: buildJpeg(MAX_BYTES - buildJpeg().length + 1),
    });

    expect(accepted.statusCode).toBe(201);
    expect(refused.statusCode).toBe(413);
    expect(readProblem(refused).status).toBe(413);
  });

  for (const type of FORMATS) {
    it(`B-06 AC-3: a ${type} photo is served without its EXIF and XMP metadata`, async () => {
      const app = await testApp();
      const admin = await createAdminHeaders(app);
      const original = BUILDERS[type]();
      expect(isMetadataLeft(original)).toBe(true);

      const photo = await uploadPhoto(app, admin, original);

      const served = (await app.inject({ method: 'GET', url: photo.large })).rawPayload;
      expect(isMetadataLeft(served)).toBe(false);
      expect(served.includes(PICTURE)).toBe(true);
      expect(served.length).toBeLessThan(original.length);
      if (type === ImageType.Webp) {
        // The header that said "EXIF and XMP follow" no longer says it, and the RIFF size is the new one.
        expect(original[WEBP_FLAGS_AT]).toBe(WEBP_METADATA_FLAGS);
        expect(served[WEBP_FLAGS_AT]).toBe(0);
        expect(served.readUInt32LE(4)).toBe(served.length - 8);
      }
    });
  }

  it('B-06 AC-1: a photo that was never uploaded is 404, also when its id is no uuid', async () => {
    const app = await testApp();

    const unknown = await app.inject({
      method: 'GET',
      url: '/photos/6f1c0a52-5b0e-4a41-9e55-0d2b6f0c9a11/large',
    });
    const malformed = await app.inject({ method: 'GET', url: '/photos/nothing/large' });

    expect(unknown.statusCode).toBe(404);
    expect(malformed.statusCode).toBe(404);
    expect(readProblem(malformed).title).toBe('NotFound');
  });

  it('B-06 AC-5: uploading without a session is 401 @BKG-AUTH-001', async () => {
    const app = await testApp();

    const response = await sendPhoto(app, {
      method: 'POST',
      url: '/admin/photos',
      bytes: buildWebp(),
    });

    expect(response.statusCode).toBe(401);
  });

  for (const role of [Role.Customer, Role.Receptionist]) {
    it(`B-06 AC-5: uploading as a ${role} is 403 @BKG-AUTH-001`, async () => {
      const app = await testApp();
      const { session } = await createSignedInUser(app, role);

      const response = await sendPhoto(app, {
        method: 'POST',
        url: '/admin/photos',
        headers: bearer(session),
        bytes: buildWebp(),
      });

      expect(response.statusCode).toBe(403);
      expect(readProblem(response).status).toBe(403);
    });
  }
});
