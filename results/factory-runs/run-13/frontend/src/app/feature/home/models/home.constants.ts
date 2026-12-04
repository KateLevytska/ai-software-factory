import { COMMON_TEXT } from '@shared/models/common-text.constants';
import type { PluralWords } from '@shared/models/plural-words.model';

/** «вільний номер», «вільні номери», «вільних номерів» by the plural category of the count (FE-TEXT-01), in the language of `identity.locale`. */
export const FREE_ROOM_WORDS: PluralWords = {
  zero: 'вільних номерів сьогодні',
  one: 'вільний номер сьогодні',
  two: 'вільні номери сьогодні',
  few: 'вільні номери сьогодні',
  many: 'вільних номерів сьогодні',
  other: 'вільні номери сьогодні',
};

/** User-facing text of the home feature (FE-TEXT-01), in the language of `identity.locale`. */
export const HOME_TEXT = {
  title: 'Знайдіть готель для відпочинку',
  lead: 'Порівняйте ціни, оберіть вільний номер на свої дати й забронюйте — готель підтвердить бронювання.',
  search: COMMON_TEXT.search,
  hotels: COMMON_TEXT.hotels,
  popular: 'Популярні готелі',
  allHotels: COMMON_TEXT.allHotels,
  noFreeRooms: 'Сьогодні вільних номерів немає',
  loading: 'Завантажуємо популярні готелі',
  emptyTitle: 'Популярних готелів поки немає',
  emptyHint: "Скоро тут з'являться готелі, які бронюють найчастіше. А поки перегляньте всі.",
  errorTitle: 'Не вдалося завантажити популярні готелі',
  errorHint: COMMON_TEXT.checkConnection,
  retry: COMMON_TEXT.retry,
} as const;
