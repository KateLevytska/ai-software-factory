import type { Notification } from '@shared/api/generated/api-models';
import { formatStayRange } from '@shared/utils/format-stay-range.util';
import type { NotificationContext } from '../models/notification-context.model';
import type { NotificationViewModel } from '../models/notification.model';
import { NOTIFICATIONS_TEXT, NOTIFICATION_TYPE_WORDS } from '../notifications.constants';
import { buildNotificationTarget } from './build-notification-target.util';
import { formatTimeAgo } from './format-time-ago.util';

/** One notification of the API as the list says it: its type in words, the hotel and the dates, the reason of a rejection, the time. */
export function toNotificationView(
  notification: Notification,
  context: NotificationContext
): NotificationViewModel {
  const stay = formatStayRange(notification.checkIn, notification.checkOut, context.locale);
  const details = NOTIFICATIONS_TEXT.details(notification.hotelName, stay);
  return {
    id: notification.id,
    title: NOTIFICATION_TYPE_WORDS[context.role][notification.type],
    details: notification.reason
      ? `${details}. ${NOTIFICATIONS_TEXT.reason(notification.reason)}`
      : details,
    time: formatTimeAgo(notification.createdAt, context.now, context.locale),
    unread: !notification.read,
    ...buildNotificationTarget(notification, context.role),
  };
}
