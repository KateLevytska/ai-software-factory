// The test database of one copy of the repository (gate `migrations`, Vitest, BE-MIG-01):
// created when it is missing and emptied before the migrations run, so a migration
// history left by another branch or an earlier attempt never blocks the check.
// Every task works in its own copy with its own TEST_DATABASE_URL (the Factory sets it).
import { sql } from 'kysely';
import { createDb } from '../src/core/db.ts';

export async function resetTestDatabase(url: string): Promise<void> {
  const name = decodeURIComponent(new URL(url).pathname.replace(/^\//, ''));
  if (!/^[A-Za-z0-9_]+$/.test(name)) throw new Error(`unexpected test database name "${name}"`);
  const server = new URL(url);
  server.pathname = '/postgres';
  const admin = createDb(server.toString());
  try {
    const found = await sql<{
      one: number;
    }>`select 1 as one from pg_database where datname = ${name}`.execute(admin);
    if (found.rows.length === 0) await sql`create database ${sql.id(name)}`.execute(admin);
  } finally {
    await admin.destroy();
  }
  const db = createDb(url);
  try {
    await sql`drop schema if exists public cascade`.execute(db);
    await sql`create schema public`.execute(db);
  } finally {
    await db.destroy();
  }
}
