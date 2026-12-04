import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import type { FastifyRequest } from 'fastify';
import { Type } from '@sinclair/typebox';
import { CONTENT_TYPES, detectImage } from '../../core/storage.ts';
import { invalid, notFound } from '../../core/errors.ts';

/** Reads an uploaded photo: the raw bytes of a JPEG, PNG or WebP image. */
export function readImage(request: FastifyRequest): { data: Buffer; extension: 'jpg' | 'png' | 'webp' } {
  const data = request.body;
  if (!Buffer.isBuffer(data) || data.length === 0) {
    throw invalid({ photo: 'Виберіть фото у форматі JPEG, PNG або WebP' });
  }
  const extension = detectImage(data);
  if (!extension) throw invalid({ photo: 'Файл не є фото JPEG, PNG або WebP. Виберіть інший файл' });
  return { data, extension };
}

export const fileRoutes: FastifyPluginAsyncTypebox = async (app) => {
  const { storage } = app.deps;

  app.get(
    '/:folder/:name',
    { schema: { params: Type.Object({ folder: Type.String(), name: Type.String() }) } },
    async (request, reply) => {
      const key = `${request.params.folder}/${request.params.name}`;
      const file = await storage.get(key);
      if (!file) throw notFound('Файл не знайдено');
      const extension = key.split('.').pop() as keyof typeof CONTENT_TYPES;
      return reply
        .header('Content-Type', CONTENT_TYPES[extension])
        .header('Content-Length', file.size)
        .header('Cache-Control', 'public, max-age=31536000, immutable')
        .header('X-Content-Type-Options', 'nosniff')
        .send(file.stream);
    },
  );
};
