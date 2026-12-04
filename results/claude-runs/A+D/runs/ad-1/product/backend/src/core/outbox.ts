// The outbox worker (BKG-EVT-001): booking events are written in the transaction of their change;
// the worker delivers each after the commit, in order, and retries it until it is processed. What a
// consumer writes is idempotent (a unique key per event and recipient); effects outside the database
// (e-mails) run after the event's transaction, so a slow or failing mailer never touches a booking.
import type { Kysely, Transaction } from 'kysely';
import type { BookingEventType } from './booking.ts';
import type { Database } from './db-schema.ts';

export interface BookingEvent {
  readonly id: number;
  readonly type: BookingEventType;
  readonly bookingId: string;
  readonly actorId: string;
  readonly reason: string | null;
  readonly createdAt: Date;
}

export interface OutboxConsumer {
  /** Records what the event means, inside the event's transaction. */
  consume(trx: Transaction<Database>, event: BookingEvent): Promise<void>;
  /** Effects outside the database, after the commit (sending the e-mails recorded). */
  deliver(): Promise<void>;
}

/** An event that failed this many times waits for a person (its last error is kept). */
const ATTEMPT_LIMIT = 5;
/** Events taken in one round. */
const BATCH_SIZE = 50;

/** Takes the oldest pending event no other worker holds and consumes it; false when none is left. */
async function handleNextEvent(
  db: Kysely<Database>,
  consumer: OutboxConsumer,
  readNow: () => Date
): Promise<boolean> {
  return db.transaction().execute(async trx => {
    const row = await trx
      .selectFrom('booking_events')
      .selectAll()
      .where('processed_at', 'is', null)
      .where('attempts', '<', ATTEMPT_LIMIT)
      .orderBy('id')
      .limit(1)
      .forUpdate()
      .skipLocked()
      .executeTakeFirst();
    if (!row) return false;
    const event: BookingEvent = {
      id: row.id,
      type: row.type,
      bookingId: row.booking_id,
      actorId: row.actor_id,
      reason: row.reason,
      createdAt: row.created_at,
    };
    await consumer.consume(trx, event);
    await trx
      .updateTable('booking_events')
      .set({ processed_at: readNow() })
      .where('id', '=', row.id)
      .execute();
    return true;
  });
}

/** Counts a failed attempt of the oldest pending event, so the next round moves past it in time. */
async function recordFailure(db: Kysely<Database>, error: unknown): Promise<void> {
  const oldest = db
    .selectFrom('booking_events')
    .select('id')
    .where('processed_at', 'is', null)
    .where('attempts', '<', ATTEMPT_LIMIT)
    .orderBy('id')
    .limit(1);
  await db
    .updateTable('booking_events')
    .set(eb => ({ attempts: eb('attempts', '+', 1), last_error: String(error) }))
    .where('id', '=', oldest)
    .execute();
}

/** The next event, its failure counted instead of thrown; false when the round should stop. */
async function tryNextEvent(
  db: Kysely<Database>,
  consumer: OutboxConsumer,
  readNow: () => Date
): Promise<boolean> {
  try {
    return await handleNextEvent(db, consumer, readNow);
  } catch (error) {
    await recordFailure(db, error);
    return false;
  }
}

/** One round: every pending event (up to a batch), then the deliveries. Returns the events processed. */
export async function runOutboxRound(
  db: Kysely<Database>,
  consumer: OutboxConsumer,
  readNow: () => Date
): Promise<number> {
  let processed = 0;
  for (let i = 0; i < BATCH_SIZE; i++) {
    if (!(await tryNextEvent(db, consumer, readNow))) break;
    processed++;
  }
  await consumer.deliver();
  return processed;
}

/** Runs a round every `intervalMs`; a round never overlaps the previous one. Returns the stop. */
export function startOutboxWorker(
  runRound: () => Promise<unknown>,
  intervalMs: number,
  reportError: (error: unknown) => void
): () => void {
  const state = { running: false };
  const timer = setInterval(() => {
    if (state.running) return;
    state.running = true;
    runRound()
      .catch(reportError)
      .finally(() => {
        state.running = false;
      });
  }, intervalMs);
  return () => clearInterval(timer);
}
