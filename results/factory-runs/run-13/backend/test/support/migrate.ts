// The migrator of the migrations folder: the suite's setup and the tests of the schema use the same one.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { FileMigrationProvider, Migrator, type Kysely, type MigrationResultSet } from 'kysely';
import type { Database } from '../../src/core/db-schema.ts';

export function createMigrator(db: Kysely<Database>): Migrator {
  return new Migrator({
    db,
    provider: new FileMigrationProvider({
      fs,
      path,
      migrationFolder: path.resolve(import.meta.dirname, '../../migrations'),
    }),
  });
}

/** Throws when a migration failed, with the migration's own error. */
export function assertMigrated({ error }: MigrationResultSet): void {
  if (error) throw error instanceof Error ? error : new Error('migration failed', { cause: error });
}
