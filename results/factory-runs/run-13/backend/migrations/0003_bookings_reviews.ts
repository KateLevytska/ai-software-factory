// Bookings and their reviews (docs/architecture/data-model.md). The database refuses two active
// bookings of one room with intersecting stays, also between concurrent transactions (BKG-INV-001).
import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  // Lets a uuid column take part in a GiST exclusion constraint.
  await sql`CREATE EXTENSION IF NOT EXISTS btree_gist`.execute(db);

  await db.schema
    .createTable('bookings')
    .addColumn('id', 'uuid', column => column.notNull().defaultTo(sql`gen_random_uuid()`))
    .addColumn('room_id', 'uuid', column => column.notNull())
    .addColumn('stay', sql`daterange`, column => column.notNull())
    .addColumn('guests', 'integer', column => column.notNull())
    .addColumn('status', 'text', column => column.notNull())
    .addColumn('price_per_night', sql`numeric(12, 2)`, column => column.notNull())
    .addColumn('price', sql`numeric(12, 2)`, column => column.notNull())
    .addColumn('owner_id', 'uuid')
    .addColumn('visitor_first_name', 'text')
    .addColumn('visitor_last_name', 'text')
    .addColumn('visitor_phone', 'text')
    .addColumn('created_by', 'uuid', column => column.notNull())
    .addColumn('rejection_reason', 'text')
    // No default: the time is the product's clock (popularity, reports), never the database's.
    .addColumn('created_at', 'timestamptz', column => column.notNull())
    .addPrimaryKeyConstraint('pk_bookings', ['id'])
    .addForeignKeyConstraint('fk_bookings_room', ['room_id'], 'rooms', ['id'])
    .addForeignKeyConstraint('fk_bookings_owner', ['owner_id'], 'users', ['id'])
    .addForeignKeyConstraint('fk_bookings_created_by', ['created_by'], 'users', ['id'])
    // BKG-INV-003: the part of the period rule that never depends on the clock. A bound is missing
    // (lower_inf, upper_inf) or the date 'infinity' (isfinite); either would hold the room for ever.
    .addCheckConstraint(
      'ck_bookings_stay',
      sql`NOT isempty(stay) AND NOT lower_inf(stay) AND NOT upper_inf(stay)
        AND isfinite(lower(stay)) AND isfinite(upper(stay)) AND lower(stay) < upper(stay)`
    )
    .addCheckConstraint('ck_bookings_guests', sql`guests > 0`)
    // IN_PROGRESS and COMPLETED are derived from CONFIRMED and the clock, never stored (BKG-LC-001).
    .addCheckConstraint(
      'ck_bookings_status',
      sql`status IN ('REQUESTED', 'NEEDS_CALL', 'CONFIRMED', 'REJECTED', 'CANCELLED')`
    )
    .addCheckConstraint(
      'ck_bookings_rejection',
      sql`status <> 'REJECTED' OR (rejection_reason IS NOT NULL AND btrim(rejection_reason) <> '')`
    )
    // BKG-DESK-001, BKG-AUTH-001: a booking is a customer's or a visitor's, never both and never neither.
    .addCheckConstraint(
      'ck_bookings_guest',
      sql`(owner_id IS NOT NULL AND visitor_first_name IS NULL AND visitor_last_name IS NULL AND visitor_phone IS NULL)
        OR (owner_id IS NULL AND visitor_first_name IS NOT NULL AND visitor_last_name IS NOT NULL AND visitor_phone IS NOT NULL)`
    )
    .execute();
  // Only the active states hold a stay (BKG-LC-001): a rejected or cancelled booking frees it.
  // The half-open range makes touching stays legal. IN_PROGRESS is a stored CONFIRMED.
  await sql`
    ALTER TABLE bookings ADD CONSTRAINT ex_bookings_room_stay
    EXCLUDE USING gist (room_id WITH =, stay WITH &&)
    WHERE (status IN ('REQUESTED', 'NEEDS_CALL', 'CONFIRMED'))
  `.execute(db);
  await db.schema.createIndex('ix_bookings_room_id').on('bookings').column('room_id').execute();
  await db.schema
    .createIndex('ix_bookings_owner_id_status')
    .on('bookings')
    .columns(['owner_id', 'status'])
    .execute();
  await db.schema
    .createIndex('ix_bookings_created_at')
    .on('bookings')
    .column('created_at')
    .execute();

  await db.schema
    .createTable('reviews')
    .addColumn('id', 'uuid', column => column.notNull().defaultTo(sql`gen_random_uuid()`))
    .addColumn('booking_id', 'uuid', column => column.notNull())
    .addColumn('rating', 'integer')
    .addColumn('comment', 'text')
    // No default: the score of a period reads it, so it is the product's clock.
    .addColumn('created_at', 'timestamptz', column => column.notNull())
    .addPrimaryKeyConstraint('pk_reviews', ['id'])
    .addForeignKeyConstraint('fk_reviews_booking', ['booking_id'], 'bookings', ['id'])
    // BKG-REV-001: one review per booking.
    .addUniqueConstraint('uq_reviews_booking', ['booking_id'])
    // BKG-REV-001: a rating or a comment (the scale is a product variable: the service checks it).
    .addCheckConstraint(
      'ck_reviews_content',
      sql`rating IS NOT NULL OR (comment IS NOT NULL AND btrim(comment) <> '')`
    )
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable('reviews').execute();
  await db.schema.dropTable('bookings').execute();
  await sql`DROP EXTENSION IF EXISTS btree_gist`.execute(db);
}
