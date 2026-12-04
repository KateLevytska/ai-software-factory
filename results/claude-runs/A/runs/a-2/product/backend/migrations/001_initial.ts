import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE EXTENSION IF NOT EXISTS citext;
    CREATE EXTENSION IF NOT EXISTS btree_gist;

    CREATE TABLE hotels (
      id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      name text NOT NULL,
      city text NOT NULL,
      address text NOT NULL,
      time_zone text NOT NULL,
      description text NOT NULL DEFAULT '',
      amenities text[] NOT NULL DEFAULT '{}',
      check_in_time time NOT NULL DEFAULT '14:00',
      check_out_time time NOT NULL DEFAULT '12:00',
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX hotels_city_idx ON hotels (lower(city));

    CREATE TABLE rooms (
      id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      hotel_id integer NOT NULL REFERENCES hotels (id) ON DELETE CASCADE,
      number text NOT NULL,
      name text NOT NULL,
      category text NOT NULL,
      capacity integer NOT NULL CHECK (capacity > 0),
      price_per_night integer NOT NULL CHECK (price_per_night > 0),
      area integer CHECK (area > 0),
      beds text NOT NULL DEFAULT '',
      description text NOT NULL DEFAULT '',
      amenities text[] NOT NULL DEFAULT '{}',
      active boolean NOT NULL DEFAULT true,
      created_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE (hotel_id, number)
    );

    CREATE TABLE photos (
      id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      hotel_id integer REFERENCES hotels (id) ON DELETE CASCADE,
      room_id integer REFERENCES rooms (id) ON DELETE CASCADE,
      storage_key text NOT NULL,
      position integer NOT NULL DEFAULT 0,
      created_at timestamptz NOT NULL DEFAULT now(),
      CHECK ((hotel_id IS NULL) <> (room_id IS NULL))
    );
    CREATE INDEX photos_hotel_idx ON photos (hotel_id, position);
    CREATE INDEX photos_room_idx ON photos (room_id, position);

    CREATE TABLE users (
      id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      email citext NOT NULL UNIQUE,
      password_hash text,
      first_name text NOT NULL,
      last_name text NOT NULL,
      phone text,
      role text NOT NULL CHECK (role IN ('customer', 'receptionist', 'admin')),
      hotel_id integer REFERENCES hotels (id),
      status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'blocked', 'archived')),
      email_confirmed_at timestamptz,
      photo_key text,
      created_at timestamptz NOT NULL DEFAULT now(),
      CHECK ((role = 'receptionist') = (hotel_id IS NOT NULL))
    );

    CREATE TABLE sessions (
      token_hash text PRIMARY KEY,
      user_id integer NOT NULL REFERENCES users (id) ON DELETE CASCADE,
      created_at timestamptz NOT NULL DEFAULT now(),
      expires_at timestamptz NOT NULL
    );
    CREATE INDEX sessions_user_idx ON sessions (user_id);

    CREATE TABLE email_codes (
      id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      user_id integer NOT NULL REFERENCES users (id) ON DELETE CASCADE,
      purpose text NOT NULL CHECK (purpose IN ('confirm_email', 'change_email', 'set_password')),
      email citext NOT NULL,
      code_hash text NOT NULL,
      attempts integer NOT NULL DEFAULT 0,
      expires_at timestamptz NOT NULL,
      consumed_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX email_codes_user_idx ON email_codes (user_id, purpose);

    CREATE TABLE bookings (
      id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      hotel_id integer NOT NULL REFERENCES hotels (id),
      room_id integer NOT NULL REFERENCES rooms (id),
      customer_id integer REFERENCES users (id),
      visitor_name text,
      visitor_phone text,
      visitor_email citext,
      guests integer NOT NULL CHECK (guests > 0),
      check_in date NOT NULL,
      check_out date NOT NULL,
      price_per_night integer NOT NULL,
      total_price integer NOT NULL,
      status text NOT NULL CHECK (status IN ('pending', 'confirmed', 'call_requested', 'rejected', 'cancelled')),
      rejection_reason text,
      created_by integer NOT NULL REFERENCES users (id),
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CHECK (check_out > check_in),
      CHECK ((customer_id IS NULL) = (visitor_name IS NOT NULL)),
      -- The front desk must never have two guests for one room and night.
      CONSTRAINT bookings_no_double_booking EXCLUDE USING gist (
        room_id WITH =,
        daterange(check_in, check_out, '[)') WITH &&
      ) WHERE (status IN ('pending', 'confirmed', 'call_requested'))
    );
    CREATE INDEX bookings_hotel_idx ON bookings (hotel_id, check_in);
    CREATE INDEX bookings_customer_idx ON bookings (customer_id, check_in);

    CREATE TABLE booking_events (
      id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      booking_id integer NOT NULL REFERENCES bookings (id) ON DELETE CASCADE,
      actor_id integer NOT NULL REFERENCES users (id),
      action text NOT NULL CHECK (action IN ('created', 'changed', 'cancelled', 'confirmed', 'call_requested', 'rejected')),
      details jsonb NOT NULL DEFAULT '{}',
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX booking_events_actor_idx ON booking_events (actor_id, created_at);
    CREATE INDEX booking_events_booking_idx ON booking_events (booking_id);

    CREATE TABLE reviews (
      id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      booking_id integer NOT NULL UNIQUE REFERENCES bookings (id),
      hotel_id integer NOT NULL REFERENCES hotels (id),
      customer_id integer NOT NULL REFERENCES users (id),
      stars integer,
      comment text,
      created_at timestamptz NOT NULL DEFAULT now(),
      CHECK (stars IS NOT NULL OR comment IS NOT NULL)
    );
    CREATE INDEX reviews_hotel_idx ON reviews (hotel_id, created_at DESC);

    CREATE TABLE notifications (
      id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      user_id integer NOT NULL REFERENCES users (id) ON DELETE CASCADE,
      kind text NOT NULL,
      booking_id integer REFERENCES bookings (id) ON DELETE CASCADE,
      title text NOT NULL,
      body text NOT NULL,
      read_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX notifications_user_idx ON notifications (user_id, created_at DESC);
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`
    DROP TABLE IF EXISTS notifications, reviews, booking_events, bookings, email_codes, sessions, users, photos, rooms, hotels CASCADE;
  `.execute(db);
}
