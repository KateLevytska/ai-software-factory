// B-02: BKG-INV-001 enforced by the database. Two active bookings of one room
// never overlap, also under concurrent requests. Half-open ranges: a stay that
// ends on the day another starts does not overlap it.
import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`CREATE EXTENSION IF NOT EXISTS btree_gist`.execute(db);
  await sql`
    ALTER TABLE bookings ADD CONSTRAINT ex_bookings_room_stay
    EXCLUDE USING gist (room_id WITH =, daterange(check_in, check_out, '[)') WITH &&)
    WHERE (status <> 'CANCELLED')
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`ALTER TABLE bookings DROP CONSTRAINT ex_bookings_room_stay`.execute(db);
}
