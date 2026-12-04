// Accounts, sessions, one-time codes, the sign-in lockout and uploaded files (BKG-AUTH-002/003,
// BKG-STAFF-001, DEF-SEC-01/03, DEF-ACC-07, DEF-IMG-01).
import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`CREATE EXTENSION IF NOT EXISTS pgcrypto`.execute(db);
  await sql`
    CREATE TABLE users (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      email text NOT NULL,
      password_hash text,
      first_name text,
      last_name text,
      phone text,
      role text NOT NULL,
      status text NOT NULL,
      email_confirmed boolean NOT NULL DEFAULT false,
      photo_key text,
      created_at timestamptz NOT NULL DEFAULT now(),
      last_sign_in_at timestamptz,
      CONSTRAINT uq_users_email UNIQUE (email),
      CONSTRAINT ck_users_role CHECK (role IN ('CUSTOMER', 'RECEPTIONIST', 'ADMIN')),
      CONSTRAINT ck_users_status CHECK (status IN ('INVITED', 'ACTIVE', 'BLOCKED', 'ARCHIVED'))
    )`.execute(db);
  await sql`
    CREATE TABLE sessions (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
      refresh_hash text NOT NULL,
      expires_at timestamptz NOT NULL,
      revoked_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT uq_sessions_refresh_hash UNIQUE (refresh_hash)
    )`.execute(db);
  await sql`CREATE INDEX ix_sessions_user ON sessions (user_id)`.execute(db);
  await sql`
    CREATE TABLE codes (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
      purpose text NOT NULL,
      code_hash text NOT NULL,
      new_email text,
      expires_at timestamptz NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT uq_codes_user_purpose UNIQUE (user_id, purpose)
    )`.execute(db);
  await sql`
    CREATE TABLE sign_in_failures (
      ip text PRIMARY KEY,
      failures integer NOT NULL,
      window_started_at timestamptz NOT NULL,
      locked_until timestamptz
    )`.execute(db);
  await sql`
    CREATE TABLE uploads (
      key text PRIMARY KEY,
      owner_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
      content_type text NOT NULL,
      size_bytes integer NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )`.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE uploads`.execute(db);
  await sql`DROP TABLE sign_in_failures`.execute(db);
  await sql`DROP TABLE codes`.execute(db);
  await sql`DROP TABLE sessions`.execute(db);
  await sql`DROP TABLE users`.execute(db);
}
