import { BookingEventType } from '@shared/api/generated/api-models';
import { NotificationBellTexts } from '@shared/models/notification-bell-texts.model';
import { choosePlural } from '@shared/utils/choose-plural.util';

/** A notification's type in words (BKG-NTF-001): one map, never a string compared in a template. */
export const NOTIFICATION_TITLES: Readonly<Record<BookingEventType, string>> = {
  [BookingEventType.BookingCreated]: 'Нове бронювання',
  [BookingEventType.BookingChanged]: 'Бронювання змінено',
  [BookingEventType.BookingCancelled]: 'Бронювання скасовано',
  [BookingEventType.BookingConfirmed]: 'Бронювання підтверджено',
  [BookingEventType.BookingCallRequested]: 'Готель просить зателефонувати',
  [BookingEventType.BookingRejected]: 'Бронювання відхилено',
};

const BELL_TITLE = 'Сповіщення';

export const NOTIFICATION_BELL_TEXT: NotificationBellTexts = {
  button: unread =>
    unread
      ? `Сповіщення, ${choosePlural(unread, { one: 'непрочитане', few: 'непрочитані', many: 'непрочитаних' })}`
      : BELL_TITLE,
  heading: BELL_TITLE,
  empty: 'Нових сповіщень немає',
  readAll: 'Прочитано',
  more: 'Ще',
  unread: 'Непрочитане',
};
