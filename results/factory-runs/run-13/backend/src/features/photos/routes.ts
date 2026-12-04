import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import { Type } from '@sinclair/typebox';
import type { FastifyInstance } from 'fastify';
import { Problem } from '../../core/errors.ts';
import { HttpStatus } from '../../core/http-status.ts';
import { acceptPhotoBytes, PhotoBytes } from '../../core/photo-body.ts';
import { Photo } from '../../core/photo-schema.ts';
import { PRODUCT_CONFIG } from '../../core/product.config.ts';
import { requirePrincipal, requireRole, Role } from '../../core/security.ts';
import { PhotoFile, PhotoFileParams } from './schemas.ts';
import { readPhoto, savePhoto, savePhotoRendition } from './service.ts';

/** The feature's paths, the contract's in Fastify's form (BE-CQ-19). */
enum PhotoRoute {
  File = '/photos/:photoId/:size',
  Upload = '/admin/photos',
  Rendition = '/admin/photos/:photoId/renditions/:size',
}

export async function registerPhotoRoutes(app: FastifyInstance): Promise<void> {
  acceptPhotoBytes(app);
  const api = app.withTypeProvider<TypeBoxTypeProvider>();
  const adminOnly = [requirePrincipal, requireRole(Role.Admin)];

  api.get(
    PhotoRoute.File,
    { schema: { params: PhotoFileParams, response: { 200: PhotoFile, 404: Problem } } },
    async (request, reply) => {
      const photo = await readPhoto(app.deps, request.params.photoId, request.params.size);
      return reply
        .type(photo.type)
        .header('cache-control', PRODUCT_CONFIG.performance.mediaCacheControl)
        .send(photo.bytes);
    }
  );

  api.post(
    PhotoRoute.Upload,
    {
      preHandler: adminOnly,
      schema: {
        body: PhotoBytes,
        response: { 201: Photo, 401: Problem, 403: Problem, 413: Problem, 422: Problem },
      },
    },
    async (request, reply) =>
      reply.code(HttpStatus.Created).send(await savePhoto(app.deps, request.body))
  );

  api.put(
    PhotoRoute.Rendition,
    {
      preHandler: adminOnly,
      schema: {
        params: PhotoFileParams,
        body: PhotoBytes,
        response: {
          204: Type.Null(),
          401: Problem,
          403: Problem,
          404: Problem,
          409: Problem,
          413: Problem,
          422: Problem,
        },
      },
    },
    async (request, reply) => {
      await savePhotoRendition(app.deps, request.params, request.body);
      return reply.code(HttpStatus.NoContent).send(null);
    }
  );
}
