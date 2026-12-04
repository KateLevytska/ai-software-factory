// Queries on notifications, always filtered by their recipient (BKG-AUTH-001, BE-SEC-02), and the
// recipients of an event (BKG-NTF-001). Never opens a transaction.
import type { BookingEventType } from '../../core/booking.ts';
import type { Executor } from '../../core/db.ts';
import { fetchPage } from '../../core/paging.ts';
import { Role, UserStatus } from '../../core/security.ts';

export interface NotificationRow {
  readonly id: string;
  readonly type: BookingEventType;
  readonly booking_id: string;
  readonly hotel_name: string;
  readonly check_in: string;
  readonly check_out: string;
  readonly reason: string | null;
  readonly created_at: Date;
  readonly read_at: Date | null;
}

function selectNotifications(db: Executor, userId: string) {
  return db
    .selectFrom('notifications')
    .innerJoin('bookings', 'bookings.id', 'notifications.booking_id')
    .innerJoin('hotels', 'hotels.id', 'bookings.hotel_id')
    .where('notifications.user_id', '=', userId);
}

/** The user's notifications, newest first. */
export async function listNotifications(
  db: Executor,
  page: { userId: string; page: number; size: number }
): Promise<{ rows: NotificationRow[]; total: number }> {
  return fetchPage(page, {
    readRows: (limit, offset) =>
      selectNotifications(db, page.userId)
        .select([
          'notifications.id',
          'notifications.type',
          'notifications.booking_id',
          'hotels.name as hotel_name',
          'bookings.check_in',
          'bookings.check_out',
          'notifications.reason',
          'notifications.created_at',
          'notifications.read_at',
        ])
        .orderBy('notifications.created_at', 'desc')
        .orderBy('notifications.id', 'desc')
        .limit(limit)
        .offset(offset)
        .execute(),
    readCount: () =>
      selectNotifications(db, page.userId)
        .select(eb => eb.fn.countAll<string>().as('count'))
        .executeTakeFirstOrThrow(),
  });
}

export async function countUnread(db: Executor, userId: string): Promise<number> {
  const row = await db
    .selectFrom('notifications')
    .select(eb => eb.fn.countAll<string>().as('count'))
    .where('user_id', '=', userId)
    .where('read_at', 'is', null)
    .executeTakeFirstOrThrow();
  return Number(row.count);
}

/** Marks the user's own notification read; false when they have none with this id. */
export async function markRead(
  db: Executor,
  target: { id: string; userId: string; now: Date }
): Promise<boolean> {
  const own = await db
    .selectFrom('notifications')
    .select('read_at')
    .where('id', '=', target.id)
    .where('user_id', '=', target.userId)
    .executeTakeFirst();
  if (!own) return false;
  if (own.read_at === null)
    await db
      .updateTable('notifications')
      .set({ read_at: target.now })
      .where('id', '=', target.id)
      .where('user_id', '=', target.userId)
      .execute();
  return true;
}

export async function markAllRead(db: Executor, userId: string, now: Date): Promise<void> {
  await db
    .updateTable('notifications')
    .set({ read_at: now })
    .where('user_id', '=', userId)
    .where('read_at', 'is', null)
    .execute();
}

/** The booking an event names: its owner and hotel. */
export async function findEventBooking(
  db: Executor,
  bookingId: string
): Promise<{ owner_id: string | null; hotel_id: string } | undefined> {
  return db
    .selectFrom('bookings')
    .select(['owner_id', 'hotel_id'])
    .where('id', '=', bookingId)
    .executeTakeFirst();
}

/** The active receptionists assigned to the hotel now (BKG-NTF-001: read from the assignments). */
export async function listHotelReceptionists(db: Executor, hotelId: string): Promise<string[]> {
  const rows = await db
    .selectFrom('receptionist_hotels')
    .innerJoin('users', 'users.id', 'receptionist_hotels.user_id')
    .select('users.id')
    .where('receptionist_hotels.hotel_id', '=', hotelId)
    .where('users.role', '=', Role.Receptionist)
    .where('users.status', '=', UserStatus.Active)
    .execute();
  return rows.map(row => row.id);
}

/** One notification per event and recipient: a retried event adds nothing (uq_notifications_event_user). */
export async function insertNotifications(
  db: Executor,
  notifications: readonly {
    event_id: number;
    user_id: string;
    booking_id: string;
    type: BookingEventType;
    reason: string | null;
    created_at: Date;
  }[]
): Promise<void> {
  if (notifications.length === 0) return;
  await db
    .insertInto('notifications')
    .values([...notifications])
    .onConflict(conflict => conflict.columns(['event_id', 'user_id']).doNothing())
    .execute();
}

export interface UnsentEmailRow {
  readonly id: string;
  readonly type: BookingEventType;
  readonly reason: string | null;
  readonly email: string;
  readonly hotel_name: string;
  readonly check_in: string;
  readonly check_out: string;
}

/** Notifications whose e-mail has not gone out yet, with what the e-mail says. */
export async function listUnsentEmails(db: Executor, limit: number): Promise<UnsentEmailRow[]> {
  return db
    .selectFrom('notifications')
    .innerJoin('users', 'users.id', 'notifications.user_id')
    .innerJoin('bookings', 'bookings.id', 'notifications.booking_id')
    .innerJoin('hotels', 'hotels.id', 'bookings.hotel_id')
    .select([
      'notifications.id',
      'notifications.type',
      'notifications.reason',
      'users.email',
      'hotels.name as hotel_name',
      'bookings.check_in',
      'bookings.check_out',
    ])
    .where('notifications.emailed_at', 'is', null)
    .orderBy('notifications.created_at')
    .limit(limit)
    .execute();
}

export async function markEmailed(db: Executor, id: string, now: Date): Promise<void> {
  await db.updateTable('notifications').set({ emailed_at: now }).where('id', '=', id).execute();
}
