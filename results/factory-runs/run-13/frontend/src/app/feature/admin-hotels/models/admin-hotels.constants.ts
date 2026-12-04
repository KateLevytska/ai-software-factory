import { LAYOUT_TEXT } from '@core/layout/layout.constants';
import { COMMON_TEXT } from '@shared/models/common-text.constants';

/** User-facing text of the admin's hotels list (FE-TEXT-01), in the language of `identity.locale`. */
export const ADMIN_HOTELS_TEXT = {
  title: LAYOUT_TEXT.adminHotels,
  lead: 'Додавайте готелі, змінюйте їх і керуйте номерами',
  add: COMMON_TEXT.add,
  rooms: COMMON_TEXT.rooms,
  edit: COMMON_TEXT.edit,
  remove: COMMON_TEXT.remove,
  roomsOf: (name: string): string => `Номери ${name}`,
  editOf: (name: string): string => `Змінити ${name}`,
  removeOf: (name: string): string => `Видалити ${name}`,
  loading: 'Завантаження готелів',
  emptyTitle: 'Готелів ще немає',
  emptyHint: 'Додайте перший готель — після цього до нього можна додавати номери.',
  errorTitle: COMMON_TEXT.hotelsLoadFailed,
  errorHint: COMMON_TEXT.checkConnection,
  retry: COMMON_TEXT.retry,
  questionTitle: 'Видалити готель?',
  question: (name: string): string =>
    `Готель ${name} і його номери зникнуть зі списків і пошуку. Цю дію не можна відмінити.`,
  deletedTitle: 'Готель видалено',
  deleted: (name: string): string => `${name} більше немає в списку.`,
  refusedTitle: 'Готель не видалено',
  refused: (name: string): string =>
    `У готелі ${name} є бронювання, що ще не завершилися. Видаліть його, коли всі вони завершаться.`,
  gone: (name: string): string => `Готелю ${name} уже немає в списку.`,
  deleteFailed: 'Не вдалося видалити готель. Спробуйте ще раз.',
} as const;
