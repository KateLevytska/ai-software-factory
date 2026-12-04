import { COMMON_TEXT } from '@shared/models/field-texts.constants';

/** User-facing text of the admin's hotels list (FE-TEXT-01). */
export const ADMIN_HOTELS_TEXT = {
  title: COMMON_TEXT.hotelsAndRooms,
  lead: 'Додавайте готелі, змінюйте їхні дані, фото й номери.',
  add: 'Додати готель',
  edit: COMMON_TEXT.change,
  empty: 'Готелів ще немає. Додайте перший.',
  failed: COMMON_TEXT.hotelsFailed,
  retry: COMMON_TEXT.retry,
  stars: (stars: number) => `${stars} ★`,
  rooms: (count: number) => `Номерів: ${count}`,
} as const;
