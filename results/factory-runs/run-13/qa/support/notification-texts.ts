import { formatShortDate } from './dates.ts';
import { NOTIFICATION_TITLE } from './desk-journey-texts.ts';
import { PRODUCT_CONFIG } from './product.ts';

/** The words of the bell and its list (approved design: notifications.md, DEF-UI-03). */
export const NOTIFICATION_TEXT = {
  bell: 'Сповіщення',
  panel: 'Сповіщення',
  readAll: 'Прочитати всі сповіщення',
  more: 'Більше',
  retry: 'Повторити',
  emptyTitle: 'Сповіщень поки немає',
  errorTitle: 'Не вдалося завантажити сповіщення',
  loading: 'Завантажуємо сповіщення',
  unreadMark: 'Непрочитане.',
  reasonPrefix: 'Причина:',
} as const;

/** How many notifications a page of the list holds (`domain.pages.notifications`). */
export const NOTIFICATIONS_PAGE_SIZE = PRODUCT_CONFIG.domain.pages.notifications;

/** The stay of a row as the list writes it: «22 груд. – 24 груд.». */
export function buildStayRange(checkIn: string, checkOut: string): string {
  const locale = PRODUCT_CONFIG.identity.locale;
  return `${formatShortDate(checkIn, locale)} – ${formatShortDate(checkOut, locale)}`;
}

/** The time of a notification made seconds ago: «щойно» or minutes. */
export const FRESH_TIME_PATTERN = /щойно|хв тому/;

/** The titles of the notifications a customer gets (the front desk acted) and a receptionist gets (a customer acted); the sentences the desk journey already names are taken from it. */
export const NOTIFICATION_TITLES = {
  confirmed: NOTIFICATION_TITLE.BOOKING_CONFIRMED,
  callRequested: NOTIFICATION_TITLE.BOOKING_CALL_REQUESTED,
  rejected: NOTIFICATION_TITLE.BOOKING_REJECTED,
  changedByDesk: NOTIFICATION_TITLE.BOOKING_CHANGED_BY_DESK,
  cancelledByDesk: NOTIFICATION_TITLE.BOOKING_CANCELLED_BY_DESK,
  createdByDesk: NOTIFICATION_TITLE.BOOKING_CREATED_BY_DESK,
  created: NOTIFICATION_TITLE.BOOKING_CREATED_FOR_DESK,
  changedByCustomer: 'Бронювання змінено клієнтом',
  cancelledByCustomer: 'Бронювання скасовано клієнтом',
} as const;
