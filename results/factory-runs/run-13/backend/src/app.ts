// Composition of the HTTP API: dependencies, error handling, OpenAPI generated
// from the route schemas (compared with the ApiContract, BE-API-04), features.
import cors from '@fastify/cors';
import swagger from '@fastify/swagger';
import Fastify, { type FastifyInstance } from 'fastify';
import { createSettableClock, systemClock, type Clock } from './core/clock.ts';
import { loadConfig, type Config } from './core/config.ts';
import { createDb } from './core/db.ts';
import { createDeliveryFailures, type DeliveryFailures } from './core/delivery-failures.ts';
import type { Deps } from './core/deps.ts';
import { installErrorHandler } from './core/errors.ts';
import { createDiskStorage, type FileStorage } from './core/file-storage.ts';
import { createStubMailer } from './core/mailer.ts';
import { createMapLinks, type MapLinks } from './core/map-links.ts';
import { installSecurityHeaders } from './core/security-headers.ts';
import { PRODUCT_CONFIG } from './core/product.config.ts';
import { registerAuthRoutes } from './features/auth/routes.ts';
import { registerAdminHotelRoutes } from './features/admin-hotels/routes.ts';
import { registerAdminReportRoutes } from './features/admin-reports/routes.ts';
import { registerAdminStaffRoutes } from './features/admin-staff/routes.ts';
import { registerAdminRoomRoutes } from './features/admin-rooms/routes.ts';
import { registerBookingRoutes } from './features/bookings/routes.ts';
import { registerDeskRoutes } from './features/desk/routes.ts';
import { registerHotelRoutes } from './features/hotels/routes.ts';
import { registerMeRoutes } from './features/me/routes.ts';
import { registerNotificationRoutes } from './features/notifications/routes.ts';
import { registerPhotoRoutes } from './features/photos/routes.ts';
import { registerTestSupportRoutes } from './features/test-support/routes.ts';

/** What a caller may replace: its own configuration, database and base clock (the app makes the clock settable). */
interface AppOverrides extends Partial<Omit<Deps, 'clock'>> {
  readonly clock?: Clock;
}

/** The files are kept on the local disk of `FILES_DIR` unless a caller brings its own storage. */
const createFileStorage = (overrides: AppOverrides, config: Config): FileStorage =>
  overrides.files ?? createDiskStorage(config.filesDir);

/** Short map links are followed on the network unless a caller brings its own. */
const createMapLinksOf = (overrides: AppOverrides): MapLinks =>
  overrides.mapLinks ?? createMapLinks();

/** A test's failures are the app's own unless a caller brings its own. */
const createDeliveryFailuresOf = (overrides: AppOverrides): DeliveryFailures =>
  overrides.deliveryFailures ?? createDeliveryFailures();

export async function buildApp(overrides: AppOverrides = {}): Promise<FastifyInstance> {
  const config = overrides.config ?? loadConfig();
  const db = overrides.db ?? createDb(config.databaseUrl);
  const deps: Deps = {
    config,
    db,
    files: createFileStorage(overrides, config),
    clock: createSettableClock(overrides.clock ?? systemClock),
    mapLinks: createMapLinksOf(overrides),
    deliveryFailures: createDeliveryFailuresOf(overrides),
    // The stub logs through the app's logger, which exists once the deps do: it is read when it logs.
    mailer:
      overrides.mailer ??
      createStubMailer({
        db,
        log: line => app.log.info(line),
        record: config.enableTestSupport,
        logCodes: !config.production,
      }),
  };

  const app = Fastify({
    logger: config.logLevel === 'silent' ? false : { level: config.logLevel },
    // The client's IP (the sign-in lockout counts by it, DEF-SEC-01) from the named proxies only.
    trustProxy: config.trustedProxies.length ? [...config.trustedProxies] : false,
    // An unknown body property or parameter is a 422 naming it, never silently dropped; every
    // broken field is named, not only the first.
    ajv: { customOptions: { removeAdditional: false, allErrors: true } },
  });
  app.decorate('deps', deps);
  app.decorateRequest('principal', null);
  installErrorHandler(app);
  installSecurityHeaders(app, config.production);

  await app.register(swagger, {
    openapi: {
      info: { title: `${PRODUCT_CONFIG.identity.name} API`, version: '0.1.0' },
      components: { securitySchemes: { bearer: { type: 'http', scheme: 'bearer' } } },
    },
  });
  await app.register(cors, {
    origin: config.corsOrigin,
    // Every method and header the web client uses (DEF-SEC-05), and the two headers it reads its numbers from.
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['authorization', 'content-type'],
    exposedHeaders: ['X-Sign-In-Attempts-Left', 'Retry-After'],
  });

  // Feature routes are registered here, one plugin per feature (BE-STRUCT-01).
  await app.register(registerAuthRoutes);
  await app.register(registerMeRoutes);
  await app.register(registerPhotoRoutes);
  await app.register(registerAdminHotelRoutes);
  await app.register(registerAdminStaffRoutes);
  await app.register(registerAdminRoomRoutes);
  await app.register(registerAdminReportRoutes);
  await app.register(registerHotelRoutes);
  await app.register(registerBookingRoutes);
  await app.register(registerDeskRoutes);
  await app.register(registerNotificationRoutes);
  if (config.enableTestSupport) await app.register(registerTestSupportRoutes);

  // The app owns the pool it created; a pool passed in belongs to the caller.
  if (!overrides.db)
    app.addHook('onClose', async () => {
      await deps.db.destroy();
    });
  return app;
}
