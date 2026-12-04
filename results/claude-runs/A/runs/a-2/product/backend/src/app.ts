import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import type { Db } from './core/db.ts';
import type { Mailer } from './core/mail.ts';
import type { Storage } from './core/storage.ts';
import { errorHandler } from './core/http.ts';
import { resolveSession } from './core/auth.ts';
import { PRODUCT_CONFIG, publicConfig } from './core/product.ts';
import { authRoutes } from './modules/auth/routes.ts';
import { profileRoutes } from './modules/profile/routes.ts';
import { catalogRoutes } from './modules/catalog/routes.ts';
import { bookingRoutes } from './modules/bookings/routes.ts';
import { deskRoutes } from './modules/desk/routes.ts';
import { notificationRoutes } from './modules/notifications/routes.ts';
import { adminHotelRoutes } from './modules/admin/hotels.routes.ts';
import { staffRoutes } from './modules/admin/staff.routes.ts';
import { reportRoutes } from './modules/admin/reports.routes.ts';
import { fileRoutes } from './modules/files/routes.ts';

/** What the application needs from the outside world; tests pass their own. */
export interface AppDeps {
  db: Db;
  mailer: Mailer;
  storage: Storage;
  /** The current instant; tests move it. */
  clock: () => Date;
}

declare module 'fastify' {
  interface FastifyInstance {
    deps: AppDeps;
  }
}

export interface AppOptions {
  corsOrigins?: string[];
  trustProxy?: string[];
  logger?: boolean;
}

export type App = FastifyInstance;

export async function buildApp(deps: AppDeps, options: AppOptions = {}): Promise<FastifyInstance> {
  const app = Fastify({
    logger: options.logger ?? false,
    trustProxy: options.trustProxy?.length ? options.trustProxy : false,
    bodyLimit: PRODUCT_CONFIG.accounts.photoMaxBytes,
    ajv: { customOptions: { allErrors: true } },
  }).withTypeProvider<TypeBoxTypeProvider>();

  app.decorate('deps', deps);
  app.decorateRequest('user', null);
  app.decorateRequest('sessionTokenHash', null);
  app.setErrorHandler(errorHandler);

  await app.register(cors, {
    origin: options.corsOrigins ?? [],
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Authorization', 'Content-Type'],
    exposedHeaders: ['Content-Disposition'],
  });

  // Photos arrive as the raw bytes of the image.
  app.addContentTypeParser(['image/jpeg', 'image/png', 'image/webp'], { parseAs: 'buffer' }, (_request, body, done) =>
    done(null, body),
  );

  app.addHook('onRequest', async (request) => {
    const session = await resolveSession(deps.db, request.headers.authorization, deps.clock());
    request.user = session?.user ?? null;
    request.sessionTokenHash = session?.tokenHash ?? null;
  });

  await app.register(
    async (api) => {
      api.get('/health', async () => ({ status: 'ok' }));
      api.get('/config', async () => publicConfig());
      await api.register(authRoutes, { prefix: '/auth' });
      await api.register(profileRoutes, { prefix: '/me' });
      await api.register(catalogRoutes);
      await api.register(bookingRoutes, { prefix: '/bookings' });
      await api.register(deskRoutes, { prefix: '/desk' });
      await api.register(notificationRoutes, { prefix: '/notifications' });
      await api.register(adminHotelRoutes, { prefix: '/admin' });
      await api.register(staffRoutes, { prefix: '/admin/staff' });
      await api.register(reportRoutes, { prefix: '/admin/reports' });
      await api.register(fileRoutes, { prefix: '/files' });
    },
    { prefix: '/api' },
  );

  return app;
}
