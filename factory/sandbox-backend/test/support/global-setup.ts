// Vitest global setup: the test database is emptied and migrated from scratch once per run.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { FileMigrationProvider, Migrator } from 'kysely';
import { testDatabaseUrl } from '../../src/core/config.ts';
import { createDb } from '../../src/core/db.ts';
import { resetTestDatabase } from '../../scripts/test-database.ts';

export async function setup(): Promise<void> {
  await resetTestDatabase(testDatabaseUrl());
  const db = createDb(testDatabaseUrl());
  const migrator = new Migrator({
    db,
    provider: new FileMigrationProvider({
      fs,
      path,
      migrationFolder: path.resolve(import.meta.dirname, '../../migrations'),
    }),
  });
  try {
    const { error } = await migrator.migrateToLatest();
    if (error)
      throw error instanceof Error ? error : new Error('migration failed', { cause: error });
  } finally {
    await db.destroy();
  }
}
