// The outbox of BKG-EVT-001: a change of a booking writes its event in its own transaction, so a
// rollback leaves none and a crash after the commit loses none; a worker delivers it afterwards.
import type { BookingEventType } from './db-schema.ts';
import type { Executor } from './db.ts';

/** What one event says: what happened to which booking of which hotel, in which stay, by whom, when. */
export interface BookingEvent {
  readonly type: BookingEventType;
  readonly bookingId: string;
  readonly hotelId: string;
  /** The stay as the booking stores it, a `daterange` text. */
  readonly stay: string;
  readonly actorId: string;
  /** The reason of a rejection. */
  readonly reason?: string;
  /** The product's clock: the event is due at once. */
  readonly at: Date;
}

/** Stores the event, unprocessed. Call it with the transaction of the change itself. */
export async function insertBookingEvent(db: Executor, event: BookingEvent): Promise<void> {
  await db
    .insertInto('booking_events')
    .values({
      type: event.type,
      booking_id: event.bookingId,
      hotel_id: event.hotelId,
      stay: event.stay,
      actor_id: event.actorId,
      reason: event.reason ?? null,
      occurred_at: event.at,
      next_attempt_at: event.at,
    })
    .execute();
}
