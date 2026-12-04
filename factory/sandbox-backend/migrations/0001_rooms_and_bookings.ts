// B-01: rooms and bookings. Availability reads both (BKG-INV-001, BKG-INV-002).
import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable('rooms')
    .addColumn('id', 'uuid', column => column.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn('room_type', 'text', column => column.notNull())
    .addColumn('capacity', 'integer', column => column.notNull())
    .addColumn('price_per_night', sql`numeric(12, 2)`, column => column.notNull())
    .addColumn('created_at', 'timestamptz', column => column.notNull().defaultTo(sql`now()`))
    .addCheckConstraint('ck_rooms_capacity', sql`capacity > 0`)
    .addCheckConstraint('ck_rooms_price', sql`price_per_night >= 0`)
    .execute();

  await db.schema
    .createTable('bookings')
    .addColumn('id', 'uuid', column => column.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn('room_id', 'uuid', column => column.notNull().references('rooms.id'))
    .addColumn('owner_id', 'text', column => column.notNull())
    .addColumn('check_in', 'date', column => column.notNull())
    .addColumn('check_out', 'date', column => column.notNull())
    .addColumn('guests', 'integer', column => column.notNull())
    .addColumn('status', 'text', column => column.notNull())
    .addColumn('total', sql`numeric(12, 2)`, column => column.notNull())
    .addColumn('created_at', 'timestamptz', column => column.notNull().defaultTo(sql`now()`))
    .addCheckConstraint('ck_bookings_stay', sql`check_in < check_out`)
    .addCheckConstraint('ck_bookings_guests', sql`guests > 0`)
    .addCheckConstraint('ck_bookings_status', sql`status in ('CONFIRMED', 'CANCELLED')`)
    .execute();

  await db.schema
    .createIndex('ix_bookings_room_stay')
    .on('bookings')
    .columns(['room_id', 'check_in'])
    .execute();
  await db.schema.createIndex('ix_bookings_owner').on('bookings').column('owner_id').execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable('bookings').execute();
  await db.schema.dropTable('rooms').execute();
}
