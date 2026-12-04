// What the app is built from; tests pass their own (BE-STRUCT: dependencies are passed, not imported).
import type { Kysely } from 'kysely';
import type { SettableClock } from './clock.ts';
import type { Config } from './config.ts';
import type { Database } from './db-schema.ts';
import type { FileStorage } from './file-storage.ts';
import type { Mailer } from './mailer.ts';
import type { Principal } from './security.ts';

export interface Deps {
  readonly config: Config;
  readonly db: Kysely<Database>;
  readonly clock: SettableClock;
  readonly mailer: Mailer;
  readonly storage: FileStorage;
  /** Follows a short map link once and answers where it leads (DEF-FORM-02); null when it cannot. */
  readonly resolveShortLink: (url: string) => Promise<string | null>;
}

declare module 'fastify' {
  interface FastifyInstance {
    deps: Deps;
  }
  interface FastifyRequest {
    principal: Principal | null;
  }
}
