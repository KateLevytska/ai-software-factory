// B-13: photos are checked by their bytes, stripped of their metadata and served cached (DEF-IMG-01).
import { describe, expect, it } from 'vitest';
import { PRODUCT_CONFIG } from '../../../src/core/product.config.ts';
import { testApp } from '../../support/app.ts';
import { call, registerCustomer } from '../../support/data.ts';

const JPEG_WITH_EXIF = Buffer.concat([
  Buffer.from('ffd8', 'hex'),
  Buffer.from('ffe1000a457869660000abcd', 'hex'),
  Buffer.from('ffdb0004abcd', 'hex'),
  Buffer.from('ffda0002', 'hex'),
  Buffer.from('0102ffd9', 'hex'),
]);
const WEBP_WITH_EXIF = (() => {
  const vp8x = Buffer.concat([
    Buffer.from('VP8X'),
    Buffer.from('0a000000', 'hex'),
    Buffer.from('08000000000000000000', 'hex'),
  ]);
  const exif = Buffer.concat([
    Buffer.from('EXIF'),
    Buffer.from('04000000', 'hex'),
    Buffer.from('abcdabcd', 'hex'),
  ]);
  const body = Buffer.concat([Buffer.from('WEBP'), vp8x, exif]);
  const size = Buffer.alloc(4);
  size.writeUInt32LE(body.length);
  return Buffer.concat([Buffer.from('RIFF'), size, body]);
})();

async function upload(
  app: Awaited<ReturnType<typeof testApp>>,
  photo: { token: string; type: string; data: Buffer }
) {
  return app.inject({
    method: 'POST',
    url: '/uploads',
    headers: { authorization: `Bearer ${photo.token}`, 'content-type': photo.type },
    payload: photo.data,
  });
}

describe('B-13 uploads', () => {
  it('B-13 AC-1: a JPEG keeps its picture and loses its EXIF', async () => {
    const app = await testApp();
    const customer = await registerCustomer(app);
    const answer = await upload(app, {
      token: customer.token,
      type: 'image/jpeg',
      data: JPEG_WITH_EXIF,
    });
    expect(answer.statusCode).toBe(201);
    const { url } = answer.json<{ url: string }>();
    const file = await app.inject({ method: 'GET', url: url.replace('http://api.test', '') });
    expect(file.rawPayload.includes(Buffer.from('Exif'))).toBe(false);
    expect(file.rawPayload.subarray(-2).toString('hex')).toBe('ffd9');
  });

  it('B-13 AC-1: a WebP loses its EXIF chunk and its flag', async () => {
    const app = await testApp();
    const customer = await registerCustomer(app);
    const answer = await upload(app, {
      token: customer.token,
      type: 'image/webp',
      data: WEBP_WITH_EXIF,
    });
    expect(answer.statusCode).toBe(201);
    const file = await app.inject({
      method: 'GET',
      url: answer.json<{ url: string }>().url.replace('http://api.test', ''),
    });
    expect(file.rawPayload.includes(Buffer.from('EXIF'))).toBe(false);
    expect(file.rawPayload.readUInt32LE(4)).toBe(file.rawPayload.length - 8);
  });

  it('B-13 AC-2: a file larger than the limit is 413, a text 422, another type 415, no session 401', async () => {
    const app = await testApp();
    const customer = await registerCustomer(app);
    const large = await upload(app, {
      token: customer.token,
      type: 'image/png',
      data: Buffer.alloc(PRODUCT_CONFIG.photos.maxUploadBytes + 1),
    });
    expect(large.statusCode).toBe(413);
    const text = await upload(app, {
      token: customer.token,
      type: 'text/plain',
      data: Buffer.from('hello'),
    });
    expect(text.statusCode).toBe(422);
    const xml = await upload(app, {
      token: customer.token,
      type: 'application/xml',
      data: Buffer.from('<a/>'),
    });
    expect(xml.statusCode).toBe(415);
    await call(app, {
      method: 'POST',
      url: '/uploads',
      headers: { 'content-type': 'image/png' },
      payload: Buffer.from('x'),
      expected: 401,
    });
    await call(app, { method: 'GET', url: '/files/abc.png', expected: 404 });
  });
});
