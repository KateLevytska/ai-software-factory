import { UserRole } from '@core/auth/user-role.enum';
import { AppRoute } from '@core/routing/app-route.enum';
import { BookingTab, NotificationType, type Notification } from '@shared/api/generated/api-models';
import { BookingLinkParam } from '@shared/models/booking-link-param.enum';

/** Where a notification leads: the page and the query that show its booking. */
export interface NotificationTarget {
  readonly link: readonly string[];
  readonly queryParams: Readonly<Record<string, string>>;
}

const CLOSED_TYPES: readonly NotificationType[] = [
  NotificationType.BookingCancelled,
  NotificationType.BookingRejected,
];

/**
 * The booking of a notification, opened where its reader keeps bookings (UC-13, UC-14,
 * BKG-NTF-001): a customer's details on `/profile`, on the tab the booking is listed in; a
 * receptionist's on `/reception` with the booking's period (the page shows the hotel that holds it).
 */
export function buildNotificationTarget(
  notification: Notification,
  role: UserRole
): NotificationTarget {
  if (role === UserRole.Receptionist) {
    return {
      link: ['/', AppRoute.Reception],
      queryParams: {
        [BookingLinkParam.From]: notification.checkIn,
        [BookingLinkParam.To]: notification.checkOut,
        [BookingLinkParam.BookingId]: notification.bookingId,
      },
    };
  }
  const tab = CLOSED_TYPES.includes(notification.type) ? BookingTab.Cancelled : BookingTab.Upcoming;
  return {
    link: ['/', AppRoute.Profile],
    queryParams: {
      [BookingLinkParam.Tab]: tab,
      [BookingLinkParam.BookingId]: notification.bookingId,
    },
  };
}
