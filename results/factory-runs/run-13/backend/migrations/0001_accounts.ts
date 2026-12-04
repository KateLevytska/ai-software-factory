// Accounts: users of every role, their sessions, the e-mail codes and the sign-in failures
// (docs/architecture/data-model.md). The photo of a user is added with the photos (0003).
import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable('users')
    .addColumn('id', 'uuid', column => column.notNull().defaultTo(sql`gen_random_uuid()`))
    .addColumn('email', 'text', column => column.notNull())
    .addColumn('password_hash', 'text')
    .addColumn('role', 'text', column => column.notNull())
    .addColumn('status', 'text', column => column.notNull())
    .addColumn('first_name', 'text')
    .addColumn('last_name', 'text')
    .addColumn('phone', 'text')
    .addColumn('email_confirmed_at', 'timestamptz')
    .addColumn('created_at', 'timestamptz', column => column.notNull().defaultTo(sql`now()`))
    .addColumn('last_sign_in_at', 'timestamptz')
    .addPrimaryKeyConstraint('pk_users', ['id'])
    .addCheckConstraint('ck_users_role', sql`role IN ('CUSTOMER', 'RECEPTIONIST', 'ADMIN')`)
    .addCheckConstraint(
      'ck_users_status',
      sql`status IN ('INVITED', 'ACTIVE', 'BLOCKED', 'ARCHIVED')`
    )
    .execute();
  // One account per e-mail, whatever its letter case (BKG-STAFF-001): an expression, so an index.
  await sql`CREATE UNIQUE INDEX uq_users_email ON users (lower(email))`.execute(db);

  await db.schema
    .createTable('sessions')
    .addColumn('id', 'uuid', column => column.notNull().defaultTo(sql`gen_random_uuid()`))
    .addColumn('user_id', 'uuid', column => column.notNull())
    .addColumn('refresh_token_hash', 'text', column => column.notNull())
    .addColumn('created_at', 'timestamptz', column => column.notNull().defaultTo(sql`now()`))
    .addColumn('expires_at', 'timestamptz', column => column.notNull())
    .addColumn('ended_at', 'timestamptz')
    .addPrimaryKeyConstraint('pk_sessions', ['id'])
    .addForeignKeyConstraint('fk_sessions_user', ['user_id'], 'users', ['id'], fk =>
      fk.onDelete('cascade')
    )
    .addUniqueConstraint('uq_sessions_refresh_token_hash', ['refresh_token_hash'])
    .execute();
  await db.schema.createIndex('ix_sessions_user_id').on('sessions').column('user_id').execute();

  await db.schema
    .createTable('email_codes')
    .addColumn('id', 'uuid', column => column.notNull().defaultTo(sql`gen_random_uuid()`))
    .addColumn('user_id', 'uuid', column => column.notNull())
    .addColumn('purpose', 'text', column => column.notNull())
    .addColumn('email', 'text', column => column.notNull())
    .addColumn('code_hash', 'text', column => column.notNull())
    .addColumn('sent_at', 'timestamptz', column => column.notNull())
    .addColumn('failed_tries', 'integer', column => column.notNull().defaultTo(0))
    .addColumn('used_at', 'timestamptz')
    .addPrimaryKeyConstraint('pk_email_codes', ['id'])
    .addForeignKeyConstraint('fk_email_codes_user', ['user_id'], 'users', ['id'], fk =>
      fk.onDelete('cascade')
    )
    // One row per user and purpose: a new code replaces it.
    .addUniqueConstraint('uq_email_codes_user_purpose', ['user_id', 'purpose'])
    .addCheckConstraint(
      'ck_email_codes_purpose',
      sql`purpose IN ('REGISTRATION', 'PASSWORD_RESET', 'EMAIL_CHANGE', 'INVITATION')`
    )
    .addCheckConstraint('ck_email_codes_failed_tries', sql`failed_tries >= 0`)
    .execute();

  await db.schema
    .createTable('sign_in_failures')
    .addColumn('id', 'uuid', column => column.notNull().defaultTo(sql`gen_random_uuid()`))
    .addColumn('ip', 'text', column => column.notNull())
    .addColumn('failed_at', 'timestamptz', column => column.notNull())
    .addPrimaryKeyConstraint('pk_sign_in_failures', ['id'])
    .execute();
  await db.schema
    .createIndex('ix_sign_in_failures_ip_failed_at')
    .on('sign_in_failures')
    .columns(['ip', 'failed_at'])
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable('sign_in_failures').execute();
  await db.schema.dropTable('email_codes').execute();
  await db.schema.dropTable('sessions').execute();
  await db.schema.dropTable('users').execute();
}
