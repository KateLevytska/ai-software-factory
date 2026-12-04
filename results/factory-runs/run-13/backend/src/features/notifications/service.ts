import type { Deps } from '../../core/deps.ts';
import { NotFound } from '../../core/errors.ts';
import { isUuid } from '../../core/ids.ts';
import { loadPage, readPageRequest } from '../../core/page.ts';
import { PRODUCT_CONFIG } from '../../core/product.config.ts';
import { RuleId } from '../../core/rule-id.ts';
import type { Principal } from '../../core/security.ts';
import {
  countNotifications,
  countUnreadNotifications,
  findNewestNotificationId,
  findNotificationRow,
  listNotificationRows,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationRow,
} from './repository.ts';
import type {
  Notification,
  NotificationPage,
  NotificationQuery,
  UnreadNotifications,
} from './schemas.ts';

const NO_SUCH_NOTIFICATION = 'There is no such notification.';

function toNotification(row: NotificationRow): Notification {
  return {
    id: row.id,
    type: row.type,
    bookingId: row.booking_id,
    hotelName: row.hotel_name,
    checkIn: row.check_in,
    checkOut: row.check_out,
    reason: row.reason,
    createdAt: row.created_at.toISOString(),
    read: row.read_at !== null,
  };
}

/** The principal's notifications, newest first, with their unread count (UC-13, UC-14). */
export async function listNotifications(
  deps: Deps,
  principal: Principal,
  query: NotificationQuery
): Promise<NotificationPage> {
  const request = readPageRequest({
    page: query.page,
    size: query.size ?? PRODUCT_CONFIG.domain.pages.notifications,
  });
  const [page, unreadCount] = await Promise.all([
    loadPage(request, {
      list: async window =>
        (await listNotificationRows(deps.db, principal, window)).map(toNotification),
      count: () => countNotifications(deps.db, principal),
    }),
    countUnreadNotifications(deps.db, principal),
  ]);
  return { ...page, unreadCount };
}

/** What the bell polls: the unread count and the newest notification's id. */
export async function getUnreadNotifications(
  deps: Deps,
  principal: Principal
): Promise<UnreadNotifications> {
  const [count, latestId] = await Promise.all([
    countUnreadNotifications(deps.db, principal),
    findNewestNotificationId(deps.db, principal),
  ]);
  return { count, latestId };
}

/** Marks one notification read; another user's, or none, is 404 (BKG-AUTH-001). */
export async function readNotification(
  deps: Deps,
  principal: Principal,
  notificationId: string
): Promise<Notification> {
  const marked = isUuid(notificationId)
    ? await markNotificationRead(deps.db, principal, { notificationId, at: deps.clock.now() })
    : false;
  const row = marked ? await findNotificationRow(deps.db, principal, notificationId) : undefined;
  if (!row) throw new NotFound(NO_SUCH_NOTIFICATION, RuleId.BkgAuth001);
  return toNotification(row);
}

export async function readAllNotifications(deps: Deps, principal: Principal): Promise<void> {
  await markAllNotificationsRead(deps.db, principal, deps.clock.now());
}
