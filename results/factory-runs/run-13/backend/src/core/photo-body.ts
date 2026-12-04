// The body of an operation that takes a photo: raw bytes, whatever Content-Type says (DEF-IMG-01).
import { Type } from '@sinclair/typebox';
import type { FastifyInstance } from 'fastify';
import { PRODUCT_CONFIG } from './product.config.ts';

/**
 * The bytes of the photo, or nothing when the request has no body. No `type`: the schema lets the
 * buffer through, and the type of the file is judged by its content (`cleanPhoto`), not by a schema.
 */
export const PhotoBytes = Type.Unsafe<Buffer | undefined>({
  description: 'The bytes of the photo, of photos.formats, at most photos.maxUploadBytes',
});

/**
 * Makes the bytes of any request of this plugin a `Buffer`, whatever its Content-Type says: the
 * JSON parser would answer a picture sent as `application/json` with a 400 instead of the 422 at
 * the field `photo`. More than `photos.maxUploadBytes` is a 413 of Fastify's own.
 */
export function acceptPhotoBytes(app: FastifyInstance): void {
  app.removeAllContentTypeParsers();
  app.addContentTypeParser(
    '*',
    { parseAs: 'buffer', bodyLimit: PRODUCT_CONFIG.photos.maxUploadBytes },
    (_request, body, done) => done(null, body)
  );
}
