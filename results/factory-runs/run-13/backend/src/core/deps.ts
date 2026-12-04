// What the app is built from; tests pass their own (BE-STRUCT: dependencies are passed, not imported).
import type { Kysely } from 'kysely';
import type { SettableClock } from './clock.ts';
import type { Config } from './config.ts';
import type { Database } from './db-schema.ts';
import type { DeliveryFailures } from './delivery-failures.ts';
import type { FileStorage } from './file-storage.ts';
import type { Mailer } from './mailer.ts';
import type { MapLinks } from './map-links.ts';
import type { Principal } from './security.ts';

export interface Deps {
  readonly config: Config;
  readonly db: Kysely<Database>;
  /** Where the product's files are kept (photos): the local disk now. */
  readonly files: FileStorage;
  /** The product's time; the real one unless test support sets a now. */
  readonly clock: SettableClock;
  /** E-mail leaves through it; the stub until a mail service is connected. */
  readonly mailer: Mailer;
  /** Where a short Google Maps link leads (DEF-FORM-02). */
  readonly mapLinks: MapLinks;
  /** Deliveries a test made fail, so the worker's retry is seen (`POST /test/delivery-failures`). */
  readonly deliveryFailures: DeliveryFailures;
}

declare module 'fastify' {
  interface FastifyInstance {
    deps: Deps;
  }
  interface FastifyRequest {
    principal: Principal | null;
  }
}
