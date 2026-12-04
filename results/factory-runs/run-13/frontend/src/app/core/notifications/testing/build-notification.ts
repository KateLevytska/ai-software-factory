import {
  NotificationType,
  type Notification,
  type NotificationPage,
} from '@shared/api/generated/api-models';

/** A notification as the API answers it: a customer's «confirmed», unread, unless told otherwise. */
export function buildNotification(overrides: Partial<Notification> = {}): Notification {
  return {
    id: 'n-1',
    type: NotificationType.BookingConfirmed,
    bookingId: 'b-1',
    hotelName: 'Forest Lodge',
    checkIn: '2026-12-10',
    checkOut: '2026-12-13',
    reason: null,
    createdAt: '2026-12-02T10:00:00.000Z',
    read: false,
    ...overrides,
  };
}

/** A page of notifications as the API answers it. */
export function buildNotificationPage(
  items: Notification[],
  overrides: Partial<NotificationPage> = {}
): NotificationPage {
  return {
    items,
    total: items.length,
    page: 0,
    size: items.length,
    unreadCount: items.filter(item => !item.read).length,
    ...overrides,
  };
}
