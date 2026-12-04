// Whether rooms still have a booking not yet over: what keeps a hotel or a room from being deleted (BKG-RES-003).
import type { Executor } from './db.ts';
import { StoredBookingStatus } from './db-schema.ts';
import { buildStayIsOver } from './booking-rows.ts';
import { Conflict } from './errors.ts';
import { RuleId } from './rule-id.ts';

/** The states that hold a booking open: REQUESTED, NEEDS_CALL and CONFIRMED (which is IN_PROGRESS once the stay has begun). */
const OPEN_STATUSES: readonly StoredBookingStatus[] = [
  StoredBookingStatus.Requested,
  StoredBookingStatus.NeedsCall,
  StoredBookingStatus.Confirmed,
];

/** Whether one of these rooms has an open booking whose stay is not over in its hotel's zone (BKG-INV-004). */
async function hasOpenBooking(
  db: Executor,
  roomIds: readonly string[],
  now: Date
): Promise<boolean> {
  if (!roomIds.length) return false;
  const row = await db
    .selectFrom('bookings')
    .innerJoin('rooms', 'rooms.id', 'bookings.room_id')
    .innerJoin('hotels', 'hotels.id', 'rooms.hotel_id')
    .select('bookings.id')
    .where('bookings.room_id', 'in', roomIds)
    .where('bookings.status', 'in', OPEN_STATUSES)
    .where(buildStayIsOver(now), '=', false)
    .limit(1)
    .executeTakeFirst();
  return row !== undefined;
}

/**
 * A 409 naming BKG-RES-003 when one of the rooms has an open booking. The caller holds the rooms
 * `FOR UPDATE`, so a booking, which takes its room `FOR SHARE`, is either seen here or refused.
 */
export async function checkNoOpenBooking(
  db: Executor,
  rooms: { readonly ids: readonly string[]; readonly now: Date; readonly message: string }
): Promise<void> {
  if (await hasOpenBooking(db, rooms.ids, rooms.now))
    throw new Conflict(rooms.message, RuleId.BkgRes003);
}
