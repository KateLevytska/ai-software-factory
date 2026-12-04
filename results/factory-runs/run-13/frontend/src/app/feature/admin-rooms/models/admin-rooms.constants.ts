import { COMMON_TEXT } from '@shared/models/common-text.constants';

/** User-facing text of the admin's rooms list (FE-TEXT-01), in the language of `identity.locale`. */
export const ADMIN_ROOMS_TEXT = {
  title: COMMON_TEXT.rooms,
  hotels: COMMON_TEXT.hotels,
  add: COMMON_TEXT.add,
  edit: COMMON_TEXT.edit,
  remove: COMMON_TEXT.remove,
  editOf: (name: string): string => `Змінити ${name}`,
  removeOf: (name: string): string => `Видалити ${name}`,
  perNight: 'за ніч',
  loading: 'Завантаження номерів',
  emptyTitle: 'Номерів ще немає',
  emptyHint: 'Додайте перший номер — гості побачать його на сторінці готелю.',
  errorTitle: COMMON_TEXT.roomsLoadFailed,
  errorHint: COMMON_TEXT.checkConnection,
  retry: COMMON_TEXT.retry,
  notFoundTitle: COMMON_TEXT.hotelNotFound,
  notFoundHint: COMMON_TEXT.hotelGone,
  toHotels: COMMON_TEXT.toList,
  questionTitle: 'Видалити номер?',
  question: (name: string): string =>
    `Номер ${name} зникне зі списків і пошуку. Завершені бронювання збережуть його назву. Цю дію не можна відмінити.`,
  deletedTitle: 'Номер видалено',
  deleted: (name: string): string => `${name} більше немає в списку.`,
  refusedTitle: 'Номер не видалено',
  refused: (name: string): string =>
    `На номер ${name} є бронювання, що ще не завершилися. Видаліть його, коли всі вони завершаться.`,
  gone: (name: string): string => `Номера ${name} уже немає в списку.`,
  deleteFailed: 'Не вдалося видалити номер. Спробуйте ще раз.',
} as const;
