// HTTP of uploads: a photo's bytes in, its key out; stored files served with a year's cache.
import { sendCreated } from '../../core/replies.ts';
import { Type } from '@sinclair/typebox';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import type { FastifyInstance } from 'fastify';
import { Problem } from '../../core/errors.ts';
import { PRODUCT_CONFIG } from '../../core/product.config.ts';
import { readPrincipal, requirePrincipal } from '../../core/security.ts';
import { PhotoBody } from '../../core/validation.ts';
import { FileParams, Upload } from './schemas.ts';
import { readStoredFile, savePhoto } from './service.ts';

enum UploadRoute {
  Uploads = '/uploads',
  File = '/files/:key',
}

const PHOTO_FIELD = 'photo';

export async function registerUploadRoutes(app: FastifyInstance): Promise<void> {
  const api = app.withTypeProvider<TypeBoxTypeProvider>();

  api.post(
    UploadRoute.Uploads,
    {
      preHandler: requirePrincipal,
      schema: {
        tags: ['uploads'],
        consumes: [...PRODUCT_CONFIG.photos.formats],
        body: PhotoBody,
        response: { 201: Upload, 401: Problem, 413: Problem, 415: Problem, 422: Problem },
      },
    },
    async (request, reply) => {
      const upload = await savePhoto(app.deps, {
        ownerId: readPrincipal(request).id,
        data: request.body,
        field: PHOTO_FIELD,
      });
      return sendCreated(reply, upload);
    }
  );

  api.get(
    UploadRoute.File,
    {
      schema: {
        tags: ['uploads'],
        params: FileParams,
        response: { 200: Type.Unknown({ description: 'The file' }), 404: Problem },
      },
    },
    async (request, reply) => {
      const file = await readStoredFile(app.deps, request.params.key);
      return reply
        .type(file.contentType)
        .header('cache-control', PRODUCT_CONFIG.performance.mediaCacheControl)
        .send(file.data);
    }
  );
}
