import { PRODUCT_CONFIG } from '@core/config/product.config';
import { COMMON_TEXT } from '@shared/models/common-text.constants';
import type { PluralWords } from '@shared/models/plural-words.model';
import { DATE_RANGE_TEXT } from '@shared/ui/date-range-field/date-range-field.constants';

const { roomsBuckets } = PRODUCT_CONFIG.domain.stay;
const LAST_BUCKET = roomsBuckets[roomsBuckets.length - 1];
/** The choice in words, from the product's buckets: «1, 2 або 3+». */
const BUCKET_CHOICE =
  roomsBuckets.length > 1
    ? `${roomsBuckets.slice(0, roomsBuckets.length - 1).join(', ')} або ${LAST_BUCKET}`
    : roomsBuckets.join('');

/** «номер», «номери», «номерів»: the hotel's units found by the search. */
export const ROOM_OFFER_WORDS: PluralWords = {
  zero: 'номерів',
  one: 'номер',
  two: 'номери',
  few: 'номери',
  many: 'номерів',
  other: 'номера',
};

/** Texts of the hotel's page (FE-TEXT-01), in the language of `identity.locale`. */
export const HOTEL_TEXT = {
  hotels: COMMON_TEXT.hotels,
  dates: DATE_RANGE_TEXT.placeholder,
  guests: COMMON_TEXT.guests,
  rooms: COMMON_TEXT.rooms,
  category: COMMON_TEXT.category,
  allCategories: 'Усі категорії',
  search: COMMON_TEXT.search,
  retry: COMMON_TEXT.retry,
  found: (rooms: string): string => `Знайдено ${rooms}`,
  loadingRooms: 'Шукаємо вільні номери',
  notFoundTitle: COMMON_TEXT.hotelNotFound,
  notFoundHint: 'За цією адресою немає готелю. Можливо, його вже прибрали зі списку.',
  hotelErrorTitle: COMMON_TEXT.hotelLoadFailed,
  hotelErrorHint: COMMON_TEXT.searchErrorHint,
  emptyTitle: 'Вільних номерів немає',
  emptyHint: 'На ці дати вільних номерів немає. Змініть дати, кількість гостей або категорію.',
  noDatesTitle: 'Оберіть дати',
  noDatesHint: 'Вкажіть заїзд і виїзд, щоб побачити вільні номери та їхню ціну за проживання.',
  errorTitle: COMMON_TEXT.roomsLoadFailed,
  errorHint: COMMON_TEXT.searchErrorHint,
  guestsInvalid: COMMON_TEXT.guestsInvalid,
  anyRooms: 'Усі кімнати',
  roomsInvalid: `Оберіть ${BUCKET_CHOICE} кімнати`,
  categoryInvalid: COMMON_TEXT.chooseCategory,
} as const;
