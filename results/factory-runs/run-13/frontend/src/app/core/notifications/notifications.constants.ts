import { NotificationType } from '@shared/api/generated/api-models';
import type { NotifiedRole } from '@core/auth/auth.constants';
import { UserRole } from '@core/auth/user-role.enum';
import { COMMON_TEXT } from '@shared/models/common-text.constants';

/** Words of the notifications (FE-TEXT-01), in the language of `identity.locale`. */
export const NOTIFICATIONS_TEXT = {
  readAll: 'Прочитати',
  readAllName: 'Прочитати всі сповіщення',
  more: COMMON_TEXT.more,
  loading: 'Завантажуємо сповіщення',
  emptyTitle: 'Сповіщень поки немає',
  emptyHint: "Тут з'являться новини про ваші бронювання.",
  errorTitle: 'Не вдалося завантажити сповіщення',
  errorHint: COMMON_TEXT.checkConnection,
  retry: COMMON_TEXT.retry,
  readAllFailed: 'Не вдалося позначити сповіщення прочитаними. Спробуйте ще раз.',
  readFailed: 'Не вдалося позначити сповіщення прочитаним.',
  justNow: 'щойно',
  reason: (reason: string) => `Причина: ${reason}`,
  details: (hotelName: string, stay: string) => `${hotelName} · ${stay}`,
} as const;

/** The types a person on the desk answers a booking with: the words are the same for the customer who reads them and the toast the desk sees. */
export const NOTIFICATION_ANSWER_WORDS = {
  [NotificationType.BookingConfirmed]: 'Бронювання підтверджено',
  [NotificationType.BookingCallRequested]: 'Просимо зателефонувати',
  [NotificationType.BookingRejected]: 'Бронювання відхилено',
} as const;

/**
 * What happened to a booking, in words of the one who reads it (one place for every role and type,
 * never compared in a template): a customer reads what the front desk did, a receptionist what the
 * customer did.
 */
export const NOTIFICATION_TYPE_WORDS: Record<NotifiedRole, Record<NotificationType, string>> = {
  [UserRole.Customer]: {
    ...NOTIFICATION_ANSWER_WORDS,
    [NotificationType.BookingCreated]: 'Для вас створено бронювання',
    [NotificationType.BookingChanged]: 'Бронювання змінено рецепцією',
    [NotificationType.BookingCancelled]: 'Бронювання скасовано рецепцією',
  },
  [UserRole.Receptionist]: {
    ...NOTIFICATION_ANSWER_WORDS,
    [NotificationType.BookingCreated]: COMMON_TEXT.newBooking,
    [NotificationType.BookingChanged]: 'Бронювання змінено клієнтом',
    [NotificationType.BookingCancelled]: 'Бронювання скасовано клієнтом',
  },
};
