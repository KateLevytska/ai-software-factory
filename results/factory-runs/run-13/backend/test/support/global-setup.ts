// Vitest global setup: the test database is emptied and migrated from scratch once per run.
import { testDatabaseUrl } from '../../src/core/config.ts';
import { createDb } from '../../src/core/db.ts';
import { resetTestDatabase } from '../../scripts/test-database.ts';
import { assertMigrated, createMigrator } from './migrate.ts';

export async function setup(): Promise<void> {
  await resetTestDatabase(testDatabaseUrl());
  const db = createDb(testDatabaseUrl());
  try {
    assertMigrated(await createMigrator(db).migrateToLatest());
  } finally {
    await db.destroy();
  }
}
