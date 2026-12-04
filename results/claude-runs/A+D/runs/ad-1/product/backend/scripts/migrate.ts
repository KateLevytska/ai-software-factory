// Migrations CLI (gate `migrations`, BE-MIG-01):
//   node --experimental-transform-types scripts/migrate.ts latest   apply all pending migrations
//   node --experimental-transform-types scripts/migrate.ts down     revert the last migration
//   node --experimental-transform-types scripts/migrate.ts check    latest → down to zero → latest: every migration applies and reverts
// Uses TEST_DATABASE_URL with --test; `check --test` starts from an empty test database.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { FileMigrationProvider, Migrator, NO_MIGRATIONS, type MigrationResultSet } from 'kysely';
import { loadConfig, testDatabaseUrl } from '../src/core/config.ts';
import { createDb } from '../src/core/db.ts';
import { resetTestDatabase } from './test-database.ts';

const command = process.argv[2] ?? 'latest';
const test = process.argv.includes('--test');
const url = test ? testDatabaseUrl() : loadConfig().databaseUrl;
if (test && command === 'check') await resetTestDatabase(url);
const db = createDb(url);
const migrator = new Migrator({
  db,
  provider: new FileMigrationProvider({
    fs,
    path,
    migrationFolder: path.resolve(import.meta.dirname, '../migrations'),
  }),
});

/** Width of the direction column ("Up", "Down") in the report. */
const DIRECTION_WIDTH = 4;

function report(step: string, { error, results }: MigrationResultSet): void {
  for (const result of results ?? [])
    process.stdout.write(
      `${step}  ${result.direction.padEnd(DIRECTION_WIDTH)} ${result.migrationName}  ${result.status}\n`
    );
  if (error) throw error instanceof Error ? error : new Error('migration failed', { cause: error });
}

try {
  if (command === 'latest') report('latest', await migrator.migrateToLatest());
  else if (command === 'down') report('down', await migrator.migrateDown());
  else if (command === 'check') {
    report('latest', await migrator.migrateToLatest());
    report('revert', await migrator.migrateTo(NO_MIGRATIONS));
    report('again', await migrator.migrateToLatest());
    process.stdout.write('ok: every migration applies and reverts\n');
  } else throw new Error(`unknown command ${command}; use latest | down | check`);
} catch (error) {
  process.stderr.write(
    `migration failed: ${error instanceof Error ? error.message : String(error)}\n`
  );
  process.exitCode = 1;
} finally {
  await db.destroy();
}
