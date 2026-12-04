// The worker of the outbox (BKG-EVT-001, BKG-NTF-001): it takes the stored booking events, makes
// the notifications and the pending e-mails of each in the transaction that marks it processed, and
// sends the e-mails after the commit, so a slow or failing mailer never holds or undoes a booking.
import { sql, type Selectable, type Transaction } from 'kysely';
import type { BookingEventsTable } from './db-schema.ts';
import { EmailDeliveryStatus, UserStatus, type Database } from './db-schema.ts';
import type { Deps } from './deps.ts';
import { buildNotificationMail } from './notification-mail.ts';
import { runTransaction } from './transactions.ts';

type StoredEvent = Selectable<BookingEventsTable>;

/** How many events and e-mails one round takes: the rest waits for the next round. */
const ROUND_SIZE = 20;
const FIRST_RETRY_SECONDS = 5;
const LONGEST_RETRY_SECONDS = 3600;
const MS_PER_SECOND = 1000;
const MAX_BACKOFF_STEPS = 20;
/** An e-mail tried this often is left alone: one that always fails never holds back the others. */
const MAX_DELIVERY_ATTEMPTS = 10;

/** Where the cause of a failed consumer or e-mail goes: the worker's log. */
export type ReportFailure = (error: unknown) => void;

/** Who is told of the event (BKG-NTF-001): the staff of its hotel for the owner's, the owner for staff's; never the actor. */
async function findRecipientIds(
  trx: Transaction<Database>,
  event: StoredEvent,
  ownerId: string | null
): Promise<string[]> {
  // A visitor has no account: nobody is told of a booking of theirs.
  if (ownerId === null) return [];
  if (event.actor_id !== ownerId) return [ownerId];
  const staff = await trx
    .selectFrom('hotel_receptionists')
    .innerJoin('users', 'users.id', 'hotel_receptionists.user_id')
    .select('users.id')
    .where('hotel_receptionists.hotel_id', '=', event.hotel_id)
    .where('users.status', 'not in', [UserStatus.Blocked, UserStatus.Archived])
    .where('users.id', '!=', event.actor_id)
    .execute();
  return staff.map(user => user.id);
}

/** The notifications and pending e-mails of one event, and its mark as processed: one unit, retried as a whole. */
async function createNotifications(
  deps: Deps,
  trx: Transaction<Database>,
  event: StoredEvent
): Promise<void> {
  const booking = await trx
    .selectFrom('bookings')
    .select('owner_id')
    .where('id', '=', event.booking_id)
    .executeTakeFirstOrThrow();
  const hotel = await trx
    .selectFrom('hotels')
    .select('name')
    .where('id', '=', event.hotel_id)
    .executeTakeFirstOrThrow();
  const recipients = await findRecipientIds(trx, event, booking.owner_id);
  if (recipients.length) {
    await trx
      .insertInto('notifications')
      .values(
        recipients.map(recipientId => ({
          event_id: event.id,
          recipient_id: recipientId,
          type: event.type,
          booking_id: event.booking_id,
          hotel_name: hotel.name,
          stay: event.stay,
          reason: event.reason,
          // The time of the event the notification reports, so a retried event is not dated late.
          created_at: event.occurred_at,
        }))
      )
      // A retried event adds nothing (uq_notifications_event_recipient, uq_email_deliveries_event_recipient).
      .onConflict(conflict => conflict.constraint('uq_notifications_event_recipient').doNothing())
      .execute();
    await trx
      .insertInto('email_deliveries')
      .values(
        recipients.map(recipientId => ({
          event_id: event.id,
          recipient_id: recipientId,
          status: EmailDeliveryStatus.Pending,
        }))
      )
      .onConflict(conflict =>
        conflict.constraint('uq_email_deliveries_event_recipient').doNothing()
      )
      .execute();
  }
  await trx
    .updateTable('booking_events')
    .set({ processed_at: deps.clock.now() })
    .where('id', '=', event.id)
    .execute();
}

/** Later and later: 5 s, 10 s, 20 s … up to an hour, on the real clock (the product's now may stand still). */
function buildRetryTime(deps: Deps, attempts: number): Date {
  const steps = Math.min(attempts, MAX_BACKOFF_STEPS);
  const seconds = Math.min(FIRST_RETRY_SECONDS * 2 ** steps, LONGEST_RETRY_SECONDS);
  return new Date(deps.clock.realNow().getTime() + seconds * MS_PER_SECOND);
}

/** Takes the next due event; a consumer that fails leaves it for a later round and never touches the booking. */
async function handleNextEvent(
  deps: Deps,
  trx: Transaction<Database>,
  report: ReportFailure
): Promise<boolean> {
  const event = await trx
    .selectFrom('booking_events')
    .selectAll()
    .where('processed_at', 'is', null)
    .where(builder =>
      builder.or([
        builder('attempts', '=', 0),
        builder('next_attempt_at', '<=', deps.clock.realNow()),
      ])
    )
    .orderBy('occurred_at')
    .orderBy('id')
    .limit(1)
    .forUpdate()
    .skipLocked()
    .executeTakeFirst();
  if (!event) return false;
  await sql`SAVEPOINT consumer`.execute(trx);
  try {
    await createNotifications(deps, trx, event);
    await sql`RELEASE SAVEPOINT consumer`.execute(trx);
  } catch (error) {
    report(error);
    await sql`ROLLBACK TO SAVEPOINT consumer`.execute(trx);
    await trx
      .updateTable('booking_events')
      .set({
        attempts: event.attempts + 1,
        next_attempt_at: buildRetryTime(deps, event.attempts + 1),
      })
      .where('id', '=', event.id)
      .execute();
  }
  return true;
}

/** Claims the pending e-mails (SENDING: one that a crash leaves there is not sent again, at most once). */
function claimDeliveries(trx: Transaction<Database>) {
  return trx
    .updateTable('email_deliveries')
    .set({ status: EmailDeliveryStatus.Sending, attempts: sql`attempts + 1` })
    .where('id', 'in', builder =>
      builder
        .selectFrom('email_deliveries')
        .select('id')
        .where('status', '=', EmailDeliveryStatus.Pending)
        .where('attempts', '<', MAX_DELIVERY_ATTEMPTS)
        // The least tried first: e-mails that keep failing queue behind the new ones.
        .orderBy('attempts')
        .orderBy('id')
        .limit(ROUND_SIZE)
        .forUpdate()
        .skipLocked()
    )
    .returning(['id', 'event_id', 'recipient_id'])
    .execute();
}

/** What an e-mail repeats: the notification of the same event and recipient, and where it goes. */
function readDeliveryValues(trx: Transaction<Database>, claimed: { id: string }[]) {
  return trx
    .selectFrom('email_deliveries')
    .innerJoin('users', 'users.id', 'email_deliveries.recipient_id')
    .innerJoin('notifications', join =>
      join
        .onRef('notifications.event_id', '=', 'email_deliveries.event_id')
        .onRef('notifications.recipient_id', '=', 'email_deliveries.recipient_id')
    )
    .select([
      'email_deliveries.id as id',
      'users.email as to',
      'notifications.type as type',
      'notifications.booking_id as bookingId',
      'notifications.hotel_name as hotelName',
      'notifications.reason as reason',
      sql<string>`lower(notifications.stay)::text`.as('checkIn'),
      sql<string>`upper(notifications.stay)::text`.as('checkOut'),
    ])
    .where(
      'email_deliveries.id',
      'in',
      claimed.map(delivery => delivery.id)
    )
    .execute();
}

type DeliveryValues = Awaited<ReturnType<typeof readDeliveryValues>>[number];

/** Sends one claimed e-mail: sent, or back to pending for the next round (a known failure). */
async function sendDelivery(
  deps: Deps,
  delivery: DeliveryValues,
  report: ReportFailure
): Promise<void> {
  try {
    if (deps.deliveryFailures.takeFailure(delivery.to))
      throw new Error('Delivery failed on request.');
    await deps.mailer.send(buildNotificationMail(delivery));
  } catch (error) {
    report(error);
    await deps.db
      .updateTable('email_deliveries')
      .set({ status: EmailDeliveryStatus.Pending })
      .where('id', '=', delivery.id)
      .execute();
    return;
  }
  await deps.db
    .updateTable('email_deliveries')
    .set({ status: EmailDeliveryStatus.Sent, sent_at: deps.clock.now() })
    .where('id', '=', delivery.id)
    .execute();
}

async function sendPendingEmails(deps: Deps, report: ReportFailure): Promise<void> {
  const deliveries = await runTransaction(deps.db, async trx => {
    const claimed = await claimDeliveries(trx);
    return claimed.length ? readDeliveryValues(trx, claimed) : [];
  });
  for (const delivery of deliveries) await sendDelivery(deps, delivery, report);
}

/** One round of the worker: the due events become notifications, then the pending e-mails go out. Answers how many events it took. */
export async function handleDueEvents(deps: Deps, report: ReportFailure): Promise<number> {
  let handled = 0;
  while (
    handled < ROUND_SIZE &&
    (await runTransaction(deps.db, trx => handleNextEvent(deps, trx, report)))
  )
    handled += 1;
  await sendPendingEmails(deps, report);
  return handled;
}
