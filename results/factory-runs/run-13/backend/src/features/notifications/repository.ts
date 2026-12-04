import { sql, type ExpressionBuilder } from 'kysely';
import type { Database } from '../../core/db-schema.ts';
import type { Executor } from '../../core/db.ts';
import type { PageWindow } from '../../core/page.ts';
import { Role, type Principal } from '../../core/security.ts';

type Scope = ExpressionBuilder<Database, 'notifications'>;

/**
 * What the principal may see (BKG-AUTH-001, BE-SEC-02): their own notifications; a receptionist's
 * only those of a booking at a hotel they serve now, so each can be opened at the desk.
 */
const isVisibleTo = (principal: Principal) => (scope: Scope) =>
  scope.and([
    scope('notifications.recipient_id', '=', principal.id),
    principal.role === Role.Receptionist
      ? scope.exists(
          scope
            .selectFrom('bookings')
            .innerJoin('rooms', 'rooms.id', 'bookings.room_id')
            .innerJoin('hotel_receptionists', 'hotel_receptionists.hotel_id', 'rooms.hotel_id')
            .select('bookings.id')
            .whereRef('bookings.id', '=', 'notifications.booking_id')
            .where('hotel_receptionists.user_id', '=', principal.id)
        )
      : scope.val(true),
  ]);

const selectOwn = (db: Executor, principal: Principal) =>
  db.selectFrom('notifications').where(isVisibleTo(principal));

const selectRows = (db: Executor, principal: Principal) =>
  selectOwn(db, principal).select([
    'id',
    'type',
    'booking_id',
    'hotel_name',
    'reason',
    'created_at',
    'read_at',
    sql<string>`lower(notifications.stay)::text`.as('check_in'),
    sql<string>`upper(notifications.stay)::text`.as('check_out'),
  ]);

/** What a notification is shown as: one row of the list. */
export type NotificationRow = Awaited<ReturnType<ReturnType<typeof selectRows>['execute']>>[number];

/** The page of the principal's notifications, newest first; the id breaks a tie so the order is stable (BE-API-05). */
export function listNotificationRows(
  db: Executor,
  principal: Principal,
  window: PageWindow
): Promise<NotificationRow[]> {
  return selectRows(db, principal)
    .orderBy('created_at', 'desc')
    .orderBy('id', 'desc')
    .limit(window.limit)
    .offset(window.offset)
    .execute();
}

/** One of the principal's notifications; undefined when it is not theirs or not there. */
export function findNotificationRow(
  db: Executor,
  principal: Principal,
  notificationId: string
): Promise<NotificationRow | undefined> {
  return selectRows(db, principal).where('id', '=', notificationId).executeTakeFirst();
}

export async function countNotifications(db: Executor, principal: Principal): Promise<number> {
  const row = await selectOwn(db, principal)
    .select(sql<number>`count(*)::int`.as('total'))
    .executeTakeFirstOrThrow();
  return row.total;
}

export async function countUnreadNotifications(
  db: Executor,
  principal: Principal
): Promise<number> {
  const row = await selectOwn(db, principal)
    .where('read_at', 'is', null)
    .select(sql<number>`count(*)::int`.as('total'))
    .executeTakeFirstOrThrow();
  return row.total;
}

/** The id of the newest notification, read or not: a change of it says a new one came. */
export async function findNewestNotificationId(
  db: Executor,
  principal: Principal
): Promise<string | null> {
  const row = await selectOwn(db, principal)
    .select('id')
    .orderBy('created_at', 'desc')
    .orderBy('id', 'desc')
    .limit(1)
    .executeTakeFirst();
  return row?.id ?? null;
}

/** Which notification is marked read, and when. */
interface ReadMark {
  readonly notificationId: string;
  readonly at: Date;
}

/** Marks one notification read (one already read keeps its time); false when it is not the principal's. */
export async function markNotificationRead(
  db: Executor,
  principal: Principal,
  mark: ReadMark
): Promise<boolean> {
  const row = await db
    .updateTable('notifications')
    .set({ read_at: sql`coalesce(read_at, ${mark.at})` })
    .where('id', '=', mark.notificationId)
    .where(isVisibleTo(principal))
    .returning(['id'])
    .executeTakeFirst();
  return row !== undefined;
}

export async function markAllNotificationsRead(
  db: Executor,
  principal: Principal,
  at: Date
): Promise<void> {
  await db
    .updateTable('notifications')
    .set({ read_at: at })
    .where('read_at', 'is', null)
    .where(isVisibleTo(principal))
    .execute();
}
