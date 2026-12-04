// What the app is built from; tests pass their own (BE-STRUCT: dependencies are passed, not imported).
import type { Kysely } from 'kysely';
import type { Clock } from './clock.ts';
import type { Config } from './config.ts';
import type { Database } from './db-schema.ts';
import type { Principal } from './security.ts';

export interface Deps {
  readonly config: Config;
  readonly db: Kysely<Database>;
  readonly clock: Clock;
}

declare module 'fastify' {
  interface FastifyInstance {
    deps: Deps;
  }
  interface FastifyRequest {
    principal: Principal | null;
  }
}
