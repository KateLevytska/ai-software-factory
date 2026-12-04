import { COMMON_TEXT } from '@shared/models/common-text.constants';

/** What the page says around its form (FE-TEXT-01). */
export const ADMIN_ROOM_FORM_TEXT = {
  newTitle: 'Новий номер',
  editTitle: COMMON_TEXT.editRoom,
  notFoundTitle: 'Номер не знайдено',
  notFoundHint: 'Його, мабуть, уже видалено. Поверніться до списку номерів.',
  hotelNotFoundTitle: COMMON_TEXT.hotelNotFound,
  hotelNotFoundHint: COMMON_TEXT.hotelGone,
  loadFailedTitle: 'Не вдалося завантажити номер',
  savedTitle: 'Номер збережено',
  saved: (name: string, hotel: string): string =>
    hotel === '' ? `Зміни й фото ${name} збережено.` : `${name} тепер на сторінці готелю ${hotel}.`,
  gone: 'Цього номера вже немає. Поверніться до списку номерів.',
  leaveTitle: COMMON_TEXT.leaveTitle,
  leave: (name: string): string => `Зміни номера ${name} і додані фото не збережено.`,
  leaveNew: 'Дані нового номера й додані фото не збережено.',
  leaveConfirm: COMMON_TEXT.exit,
  leaveStay: COMMON_TEXT.leaveStay,
} as const;
