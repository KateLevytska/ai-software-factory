// Hotels, their rooms and photos, and the receptionists assigned to them (BKG-RES-001/003, BKG-STAFF-001).
import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE hotels (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      name text NOT NULL,
      city text NOT NULL,
      country text NOT NULL,
      stars integer NOT NULL,
      description text NOT NULL,
      amenities text[] NOT NULL DEFAULT '{}',
      time_zone text NOT NULL,
      check_in_time text NOT NULL,
      map_link text,
      latitude double precision,
      longitude double precision,
      created_at timestamptz NOT NULL DEFAULT now(),
      deleted_at timestamptz,
      CONSTRAINT ck_hotels_stars CHECK (stars BETWEEN 1 AND 5)
    )`.execute(db);
  await sql`
    CREATE TABLE hotel_photos (
      hotel_id uuid NOT NULL REFERENCES hotels (id) ON DELETE CASCADE,
      position integer NOT NULL,
      file_key text NOT NULL,
      PRIMARY KEY (hotel_id, position)
    )`.execute(db);
  await sql`
    CREATE TABLE receptionist_hotels (
      user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
      hotel_id uuid NOT NULL REFERENCES hotels (id) ON DELETE CASCADE,
      PRIMARY KEY (user_id, hotel_id)
    )`.execute(db);
  await sql`CREATE INDEX ix_receptionist_hotels_hotel ON receptionist_hotels (hotel_id)`.execute(
    db
  );
  await sql`
    CREATE TABLE rooms (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      hotel_id uuid NOT NULL REFERENCES hotels (id),
      name text NOT NULL,
      category text NOT NULL,
      rooms integer NOT NULL,
      capacity integer NOT NULL,
      size_m2 integer NOT NULL,
      features text[] NOT NULL DEFAULT '{}',
      description text NOT NULL DEFAULT '',
      price_per_night numeric(12, 2) NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      deleted_at timestamptz,
      CONSTRAINT ck_rooms_capacity CHECK (capacity > 0),
      CONSTRAINT ck_rooms_rooms CHECK (rooms > 0),
      CONSTRAINT ck_rooms_price CHECK (price_per_night > 0)
    )`.execute(db);
  await sql`CREATE INDEX ix_rooms_hotel ON rooms (hotel_id)`.execute(db);
  await sql`
    CREATE TABLE room_photos (
      room_id uuid NOT NULL REFERENCES rooms (id) ON DELETE CASCADE,
      position integer NOT NULL,
      file_key text NOT NULL,
      PRIMARY KEY (room_id, position)
    )`.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE room_photos`.execute(db);
  await sql`DROP TABLE rooms`.execute(db);
  await sql`DROP TABLE receptionist_hotels`.execute(db);
  await sql`DROP TABLE hotel_photos`.execute(db);
  await sql`DROP TABLE hotels`.execute(db);
}
