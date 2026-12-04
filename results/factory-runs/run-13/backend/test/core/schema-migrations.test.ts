// The migrations build the data model of docs/architecture/data-model.md and take it apart again.
import { NO_MIGRATIONS, sql, type Kysely } from 'kysely';
import { describe, expect, it, onTestFinished } from 'vitest';
import { resetTestDatabase } from '../../scripts/test-database.ts';
import { testDatabaseUrl } from '../../src/core/config.ts';
import { createDb } from '../../src/core/db.ts';
import type { Database } from '../../src/core/db-schema.ts';
import { openTestDb } from '../support/db.ts';
import { assertMigrated, createMigrator } from '../support/migrate.ts';

const TABLES = [
  'booking_events',
  'bookings',
  'email_codes',
  'email_deliveries',
  'hotel_receptionists',
  'hotels',
  'notifications',
  'photo_renditions',
  'photos',
  'reviews',
  'rooms',
  'sent_emails',
  'sessions',
  'sign_in_failures',
  'users',
];

/** The constraints and unique indexes the data model names. */
const CONSTRAINTS = [
  'ex_bookings_room_stay',
  'ck_bookings_stay',
  'ck_bookings_guests',
  'ck_rooms_capacity',
  'ck_bookings_status',
  'ck_bookings_rejection',
  'ck_bookings_guest',
  'uq_reviews_booking',
  'ck_reviews_content',
  'uq_notifications_event_recipient',
  'uq_email_deliveries_event_recipient',
  'fk_booking_events_booking',
  'uq_users_email',
  'pk_hotel_receptionists',
  'ck_hotels_stars',
  'ck_rooms_price',
  'ck_rooms_rooms_count',
  'uq_photos_hotel_position',
  'uq_photos_room_position',
  'ck_photos_owner',
];

/** The other indexes of the data model. */
const INDEXES = [
  'ix_bookings_room_id',
  'ix_bookings_owner_id_status',
  'ix_bookings_created_at',
  'ix_rooms_hotel_id',
  'ix_notifications_recipient_id_created_at',
  'ix_booking_events_due',
  'ix_booking_events_hotel_id_occurred_at',
  'ix_hotel_receptionists_user_id',
  'ix_sign_in_failures_ip_failed_at',
];

async function listTables(db: Kysely<Database>): Promise<string[]> {
  const { rows } = await sql<{ name: string }>`
    SELECT table_name AS name FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name NOT LIKE 'kysely_%'
  `.execute(db);
  // Sorted here, not by the database: its collation differs between installations.
  return rows.map(row => row.name).sort();
}

/** A database of its own, emptied first: reverting the migrations never touches the suite's. */
async function openScratchDb(): Promise<Kysely<Database>> {
  const url = new URL(testDatabaseUrl());
  url.pathname = `${url.pathname}_revert`;
  await resetTestDatabase(url.toString());
  const db = createDb(url.toString());
  onTestFinished(() => db.destroy());
  return db;
}

describe('the schema of the data model', () => {
  it('B-01 AC-1: the migrations create every table of the data model', async () => {
    const db = openTestDb();

    expect(await listTables(db)).toEqual(TABLES);
  });

  it('B-01 AC-1: the constraints and indexes the data model names exist', async () => {
    const db = openTestDb();

    const { rows } = await sql<{ name: string }>`
      SELECT conname AS name FROM pg_constraint WHERE connamespace = 'public'::regnamespace
      UNION SELECT indexname FROM pg_indexes WHERE schemaname = 'public'
    `.execute(db);

    expect(rows.map(row => row.name)).toEqual(expect.arrayContaining([...CONSTRAINTS, ...INDEXES]));
  });

  it('B-01 AC-1: reverting the migrations removes every table, applying them again brings them back', async () => {
    const db = await openScratchDb();
    const migrator = createMigrator(db);

    assertMigrated(await migrator.migrateToLatest());
    expect(await listTables(db)).toEqual(TABLES);

    assertMigrated(await migrator.migrateTo(NO_MIGRATIONS));
    expect(await listTables(db)).toEqual([]);

    assertMigrated(await migrator.migrateToLatest());
    expect(await listTables(db)).toEqual(TABLES);
  });
});
