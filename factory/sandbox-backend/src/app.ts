// Composition of the HTTP API: dependencies, error handling, OpenAPI generated
// from the route schemas (compared with the ApiContract, BE-API-04), features.
import cors from '@fastify/cors';
import swagger from '@fastify/swagger';
import Fastify, { type FastifyInstance } from 'fastify';
import { systemClock } from './core/clock.ts';
import { loadConfig } from './core/config.ts';
import { createDb } from './core/db.ts';
import type { Deps } from './core/deps.ts';
import { installErrorHandler } from './core/errors.ts';
import { installSecurityHeaders } from './core/security-headers.ts';
import { registerAuthRoutes } from './features/auth/routes.ts';
import { registerBookingRoutes } from './features/bookings/routes.ts';
import { registerRoomRoutes } from './features/rooms/routes.ts';
import { PRODUCT_CONFIG } from './core/product.config.ts';

export async function buildApp(overrides: Partial<Deps> = {}): Promise<FastifyInstance> {
  const config = overrides.config ?? loadConfig();
  const deps: Deps = {
    config,
    db: overrides.db ?? createDb(config.databaseUrl),
    clock: overrides.clock ?? systemClock,
  };

  const app = Fastify({
    logger: config.logLevel === 'silent' ? false : { level: config.logLevel },
    // The client's IP (the sign-in lockout counts by it, DEF-SEC-01) from the named proxies only.
    trustProxy: config.trustedProxies.length ? [...config.trustedProxies] : false,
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
  await app.register(cors, { origin: config.corsOrigin });

  await app.register(registerAuthRoutes);
  await app.register(registerRoomRoutes);
  await app.register(registerBookingRoutes);

  // The app owns the pool it created; a pool passed in belongs to the caller.
  if (!overrides.db)
    app.addHook('onClose', async () => {
      await deps.db.destroy();
    });
  return app;
}
