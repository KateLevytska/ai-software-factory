// Bookings with the no-overlap guarantee (BKG-INV-001) held by an exclusion constraint, their
// events (outbox, BKG-EVT-001), the notifications (BKG-NTF-001) and the reviews (BKG-REV-001).
import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`CREATE EXTENSION IF NOT EXISTS btree_gist`.execute(db);
  await sql`
    CREATE TABLE bookings (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      hotel_id uuid NOT NULL REFERENCES hotels (id),
      room_id uuid NOT NULL REFERENCES rooms (id),
      owner_id uuid REFERENCES users (id),
      visitor_first_name text,
      visitor_last_name text,
      visitor_phone text,
      created_by uuid NOT NULL REFERENCES users (id),
      check_in date NOT NULL,
      check_out date NOT NULL,
      guests integer NOT NULL,
      status text NOT NULL,
      reason text,
      price_per_night numeric(12, 2) NOT NULL,
      created_at timestamptz NOT NULL,
      updated_at timestamptz NOT NULL,
      decided_at timestamptz,
      CONSTRAINT ck_bookings_period CHECK (check_out > check_in),
      CONSTRAINT ck_bookings_guests CHECK (guests > 0),
      CONSTRAINT ck_bookings_status CHECK (
        status IN ('REQUESTED', 'CONFIRMED', 'NEEDS_CALL', 'REJECTED', 'CANCELLED')
      ),
      CONSTRAINT ck_bookings_guest CHECK (
        (owner_id IS NOT NULL AND visitor_first_name IS NULL AND visitor_last_name IS NULL
          AND visitor_phone IS NULL)
        OR (owner_id IS NULL AND visitor_first_name IS NOT NULL AND visitor_last_name IS NOT NULL
          AND visitor_phone IS NOT NULL)
      ),
      CONSTRAINT ex_bookings_room_stay EXCLUDE USING gist (
        room_id WITH =, daterange(check_in, check_out, '[)') WITH &&
      ) WHERE (status IN ('REQUESTED', 'CONFIRMED', 'NEEDS_CALL'))
    )`.execute(db);
  await sql`CREATE INDEX ix_bookings_hotel_check_in ON bookings (hotel_id, check_in)`.execute(db);
  await sql`CREATE INDEX ix_bookings_owner ON bookings (owner_id)`.execute(db);
  await sql`
    CREATE TABLE booking_events (
      id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      type text NOT NULL,
      booking_id uuid NOT NULL REFERENCES bookings (id) ON DELETE CASCADE,
      actor_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
      reason text,
      created_at timestamptz NOT NULL,
      processed_at timestamptz,
      attempts integer NOT NULL DEFAULT 0,
      last_error text
    )`.execute(db);
  await sql`CREATE INDEX ix_booking_events_pending ON booking_events (id) WHERE processed_at IS NULL`.execute(
    db
  );
  await sql`
    CREATE TABLE notifications (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      event_id integer NOT NULL REFERENCES booking_events (id) ON DELETE CASCADE,
      user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
      booking_id uuid NOT NULL REFERENCES bookings (id) ON DELETE CASCADE,
      type text NOT NULL,
      reason text,
      created_at timestamptz NOT NULL,
      read_at timestamptz,
      emailed_at timestamptz,
      CONSTRAINT uq_notifications_event_user UNIQUE (event_id, user_id)
    )`.execute(db);
  await sql`CREATE INDEX ix_notifications_user ON notifications (user_id, created_at DESC)`.execute(
    db
  );
  await sql`
    CREATE TABLE reviews (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      booking_id uuid NOT NULL REFERENCES bookings (id) ON DELETE CASCADE,
      hotel_id uuid NOT NULL REFERENCES hotels (id),
      author_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
      rating integer,
      comment text,
      created_at timestamptz NOT NULL,
      CONSTRAINT uq_reviews_booking UNIQUE (booking_id),
      CONSTRAINT ck_reviews_content CHECK (rating IS NOT NULL OR comment IS NOT NULL)
    )`.execute(db);
  await sql`CREATE INDEX ix_reviews_hotel ON reviews (hotel_id)`.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE reviews`.execute(db);
  await sql`DROP TABLE notifications`.execute(db);
  await sql`DROP TABLE booking_events`.execute(db);
  await sql`DROP TABLE bookings`.execute(db);
}
