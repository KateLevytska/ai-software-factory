import { COMMON_TEXT } from '@shared/models/common-text.constants';

/** What the page says around its form (FE-TEXT-01). */
export const ADMIN_HOTEL_FORM_TEXT = {
  newTitle: 'Новий готель',
  newLead: 'Заповніть дані, оберіть зі списків і додайте фото',
  editTitle: COMMON_TEXT.editHotel,
  notFoundTitle: COMMON_TEXT.hotelNotFound,
  notFoundHint: COMMON_TEXT.hotelGone,
  toList: COMMON_TEXT.toList,
  loadFailedTitle: COMMON_TEXT.hotelLoadFailed,
  checkConnection: COMMON_TEXT.checkConnection,
  retry: COMMON_TEXT.retry,
  savedTitle: 'Готель збережено',
  saved: (name: string): string => `Зміни й фото ${name} збережено.`,
  gone: 'Цього готелю вже немає. Поверніться до списку готелів.',
  leaveTitle: COMMON_TEXT.leaveTitle,
  leave: (name: string): string => `Зміни готелю ${name} і додані фото не збережено.`,
  leaveNew: 'Дані нового готелю й додані фото не збережено.',
  leaveConfirm: COMMON_TEXT.exit,
  leaveStay: COMMON_TEXT.leaveStay,
} as const;
