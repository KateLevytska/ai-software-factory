// The outbox of booking events, the notifications and e-mails made from it, and the test mailer's
// log (docs/architecture/data-model.md): BKG-EVT-001, BKG-NTF-001.
import { sql, type Kysely } from 'kysely';

/** The events of BKG-EVT-001, the same list for an event and the notification made from it. */
const EVENT_TYPES = sql`type IN ('BOOKING_CREATED', 'BOOKING_CHANGED', 'BOOKING_CANCELLED', 'BOOKING_CONFIRMED', 'BOOKING_CALL_REQUESTED', 'BOOKING_REJECTED')`;

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable('booking_events')
    .addColumn('id', 'uuid', column => column.notNull().defaultTo(sql`gen_random_uuid()`))
    .addColumn('type', 'text', column => column.notNull())
    .addColumn('booking_id', 'uuid', column => column.notNull())
    .addColumn('hotel_id', 'uuid', column => column.notNull())
    .addColumn('stay', sql`daterange`, column => column.notNull())
    .addColumn('actor_id', 'uuid', column => column.notNull())
    .addColumn('reason', 'text')
    .addColumn('occurred_at', 'timestamptz', column => column.notNull())
    .addColumn('processed_at', 'timestamptz')
    .addColumn('attempts', 'integer', column => column.notNull().defaultTo(0))
    .addColumn('next_attempt_at', 'timestamptz', column => column.notNull())
    .addPrimaryKeyConstraint('pk_booking_events', ['id'])
    // No event without its booking: both are written in one transaction (BKG-EVT-001).
    .addForeignKeyConstraint('fk_booking_events_booking', ['booking_id'], 'bookings', ['id'])
    .addForeignKeyConstraint('fk_booking_events_hotel', ['hotel_id'], 'hotels', ['id'])
    .addForeignKeyConstraint('fk_booking_events_actor', ['actor_id'], 'users', ['id'])
    .addCheckConstraint('ck_booking_events_type', EVENT_TYPES)
    .execute();
  await sql`
    CREATE INDEX ix_booking_events_due ON booking_events (next_attempt_at) WHERE processed_at IS NULL
  `.execute(db);
  await db.schema
    .createIndex('ix_booking_events_hotel_id_occurred_at')
    .on('booking_events')
    .columns(['hotel_id', 'occurred_at'])
    .execute();

  await db.schema
    .createTable('notifications')
    .addColumn('id', 'uuid', column => column.notNull().defaultTo(sql`gen_random_uuid()`))
    .addColumn('event_id', 'uuid', column => column.notNull())
    .addColumn('recipient_id', 'uuid', column => column.notNull())
    .addColumn('type', 'text', column => column.notNull())
    .addColumn('booking_id', 'uuid', column => column.notNull())
    .addColumn('hotel_name', 'text', column => column.notNull())
    .addColumn('stay', sql`daterange`, column => column.notNull())
    .addColumn('reason', 'text')
    // No default: the list is ordered by it, so it is the product's clock.
    .addColumn('created_at', 'timestamptz', column => column.notNull())
    .addColumn('read_at', 'timestamptz')
    .addPrimaryKeyConstraint('pk_notifications', ['id'])
    .addForeignKeyConstraint('fk_notifications_event', ['event_id'], 'booking_events', ['id'])
    .addForeignKeyConstraint('fk_notifications_recipient', ['recipient_id'], 'users', ['id'])
    .addForeignKeyConstraint('fk_notifications_booking', ['booking_id'], 'bookings', ['id'])
    // BKG-NTF-001: one notification per event and recipient, so a retried event adds nothing.
    .addUniqueConstraint('uq_notifications_event_recipient', ['event_id', 'recipient_id'])
    .addCheckConstraint('ck_notifications_type', EVENT_TYPES)
    .execute();
  await sql`
    CREATE INDEX ix_notifications_recipient_id_created_at ON notifications (recipient_id, created_at DESC)
  `.execute(db);

  await db.schema
    .createTable('email_deliveries')
    .addColumn('id', 'uuid', column => column.notNull().defaultTo(sql`gen_random_uuid()`))
    .addColumn('event_id', 'uuid', column => column.notNull())
    .addColumn('recipient_id', 'uuid', column => column.notNull())
    .addColumn('status', 'text', column => column.notNull())
    .addColumn('attempts', 'integer', column => column.notNull().defaultTo(0))
    .addColumn('sent_at', 'timestamptz')
    .addPrimaryKeyConstraint('pk_email_deliveries', ['id'])
    .addForeignKeyConstraint('fk_email_deliveries_event', ['event_id'], 'booking_events', ['id'])
    .addForeignKeyConstraint('fk_email_deliveries_recipient', ['recipient_id'], 'users', ['id'])
    // BKG-NTF-001: one e-mail per event and recipient.
    .addUniqueConstraint('uq_email_deliveries_event_recipient', ['event_id', 'recipient_id'])
    .addCheckConstraint('ck_email_deliveries_status', sql`status IN ('PENDING', 'SENDING', 'SENT')`)
    .execute();

  // Written by the stub mailer only with test support on; no foreign key: it is a log, not data.
  await db.schema
    .createTable('sent_emails')
    .addColumn('id', 'uuid', column => column.notNull().defaultTo(sql`gen_random_uuid()`))
    .addColumn('recipient', 'text', column => column.notNull())
    .addColumn('kind', 'text', column => column.notNull())
    .addColumn('subject', 'text', column => column.notNull())
    .addColumn('body', 'text', column => column.notNull())
    .addColumn('code', 'text')
    .addColumn('booking_id', 'uuid')
    .addColumn('created_at', 'timestamptz', column => column.notNull().defaultTo(sql`now()`))
    .addPrimaryKeyConstraint('pk_sent_emails', ['id'])
    .addCheckConstraint(
      'ck_sent_emails_kind',
      sql`kind IN ('REGISTRATION_CODE', 'PASSWORD_RESET_CODE', 'EMAIL_CHANGE_CODE', 'INVITATION_CODE', 'NOTIFICATION')`
    )
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable('sent_emails').execute();
  await db.schema.dropTable('email_deliveries').execute();
  await db.schema.dropTable('notifications').execute();
  await db.schema.dropTable('booking_events').execute();
}
