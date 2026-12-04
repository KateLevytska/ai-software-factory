// Composition of the HTTP API: dependencies, error handling, OpenAPI generated
// from the route schemas (compared with the ApiContract, BE-API-04), features.
import cors from '@fastify/cors';
import swagger from '@fastify/swagger';
import Fastify, { type FastifyInstance } from 'fastify';
import { SettableClock } from './core/clock.ts';
import { loadConfig } from './core/config.ts';
import { createDb } from './core/db.ts';
import type { Deps } from './core/deps.ts';
import { installErrorHandler } from './core/errors.ts';
import { LocalDiskStorage } from './core/file-storage.ts';
import { StubMailer } from './core/mailer.ts';
import { followShortLink } from './core/map-link.ts';
import { installSecurityHeaders } from './core/security-headers.ts';
import { PRODUCT_CONFIG } from './core/product.config.ts';
import { runOutboxRound, startOutboxWorker } from './core/outbox.ts';
import { registerAccountRoutes } from './features/account/routes.ts';
import { registerAdminHotelRoutes } from './features/admin-hotels/routes.ts';
import { registerBookingRoutes } from './features/bookings/routes.ts';
import { registerCatalogRoutes } from './features/catalog/routes.ts';
import { registerDeskRoutes } from './features/desk/routes.ts';
import { registerNotificationRoutes } from './features/notifications/routes.ts';
import { createNotificationConsumer } from './features/notifications/service.ts';
import { registerReportRoutes } from './features/reports/routes.ts';
import { registerStaffRoutes } from './features/staff/routes.ts';
import { registerTestSupportRoutes } from './features/test-support/routes.ts';
import { registerUploadRoutes } from './features/uploads/routes.ts';

/** The browser's methods and headers the web client sends (DEF-SEC-05). */
const CORS_METHODS = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'];
const CORS_HEADERS = ['authorization', 'content-type'];

/** Every unknown field or parameter is refused (BKG-RES-002), never silently dropped. */
const AJV_OPTIONS = { removeAdditional: false, coerceTypes: 'array', useDefaults: true } as const;

function buildDeps(app: FastifyInstance, overrides: Partial<Deps>): Deps {
  const config = overrides.config ?? loadConfig();
  return {
    config,
    db: overrides.db ?? createDb(config.databaseUrl),
    clock: overrides.clock ?? new SettableClock(),
    mailer: overrides.mailer ?? new StubMailer(message => app.log.info(message)),
    storage: overrides.storage ?? new LocalDiskStorage(config.storageDir),
    resolveShortLink: overrides.resolveShortLink ?? followShortLink,
  };
}

/** Photos arrive as their own bytes (DEF-IMG-01): at most the upload limit, above it 413. */
function installPhotoParser(app: FastifyInstance): void {
  app.addContentTypeParser(
    [...PRODUCT_CONFIG.photos.formats],
    { parseAs: 'buffer', bodyLimit: PRODUCT_CONFIG.photos.maxUploadBytes },
    (_request, body, done) => done(null, body)
  );
}

async function registerFeatures(app: FastifyInstance): Promise<void> {
  await app.register(registerAccountRoutes);
  await app.register(registerUploadRoutes);
  await app.register(registerCatalogRoutes);
  await app.register(registerBookingRoutes);
  await app.register(registerDeskRoutes);
  await app.register(registerNotificationRoutes);
  await app.register(registerAdminHotelRoutes);
  await app.register(registerStaffRoutes);
  await app.register(registerReportRoutes);
  if (app.deps.config.enableTestSupport) await app.register(registerTestSupportRoutes);
}

/** The outbox worker delivers booking events after their commit (BKG-EVT-001); tests run it by hand. */
function installOutboxWorker(app: FastifyInstance): void {
  const { deps } = app;
  if (deps.config.outboxIntervalMs <= 0) return;
  const consumer = createNotificationConsumer(deps);
  const stop = startOutboxWorker(
    () => runOutboxRound(deps.db, consumer, () => deps.clock.getNow()),
    deps.config.outboxIntervalMs,
    error => app.log.error(error)
  );
  app.addHook('onClose', async () => stop());
}

export async function buildApp(overrides: Partial<Deps> = {}): Promise<FastifyInstance> {
  const config = overrides.config ?? loadConfig();
  const app = Fastify({
    logger: config.logLevel === 'silent' ? false : { level: config.logLevel },
    // The client's IP (the sign-in lockout counts by it, DEF-SEC-01) from the named proxies only.
    trustProxy: config.trustedProxies.length ? [...config.trustedProxies] : false,
    ajv: { customOptions: AJV_OPTIONS },
  });
  const deps = buildDeps(app, { ...overrides, config });
  app.decorate('deps', deps);
  app.decorateRequest('principal', null);
  installErrorHandler(app);
  installSecurityHeaders(app, config.production);
  installPhotoParser(app);

  await app.register(swagger, {
    openapi: {
      info: { title: `${PRODUCT_CONFIG.identity.name} API`, version: '1.0.0' },
      components: { securitySchemes: { bearer: { type: 'http', scheme: 'bearer' } } },
    },
  });
  await app.register(cors, {
    origin: config.corsOrigin,
    methods: CORS_METHODS,
    allowedHeaders: CORS_HEADERS,
  });
  await registerFeatures(app);
  installOutboxWorker(app);

  // The app owns the pool it created; a pool passed in belongs to the caller.
  if (!overrides.db)
    app.addHook('onClose', async () => {
      await deps.db.destroy();
    });
  return app;
}
