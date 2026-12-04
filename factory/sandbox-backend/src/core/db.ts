// The one pool and Kysely instance (BE-DATA-07). The pool connects lazily, so
// the app (and the API contract check) can start without a database.
import { Kysely, PostgresDialect, type Transaction } from 'kysely';
import pg from 'pg';
import type { Database } from './db-schema.ts';

// Calendar dates stay strings: no time zone is attached to a hotel-local date.
pg.types.setTypeParser(pg.types.builtins.DATE, (value: string) => value);

/** What a repository runs its queries on: the database, or the transaction its service opened (BE-DATA-03). */
export type Executor = Kysely<Database> | Transaction<Database>;

export function createDb(databaseUrl: string): Kysely<Database> {
  return new Kysely<Database>({
    dialect: new PostgresDialect({ pool: new pg.Pool({ connectionString: databaseUrl, max: 10 }) }),
  });
}
