import { ADMIN_ROOMS_TEXT } from './admin-rooms-texts.ts';
import { PRODUCT_CONFIG } from './product.ts';
import { CHOICE_ERRORS, ChoiceSection } from './choice-texts.ts';

/** The words of the hotel page `/hotels/:id` (approved design `hotel.md`, section 9). */
export const HOTEL_PAGE_TEXT = {
  aboutHeading: 'Про готель',
  notFound: 'Готель не знайдено',
  noDates: 'Оберіть дати',
  noRooms: 'Вільних номерів немає',
  changeHint: 'Змініть дати',
  loadFailed: ADMIN_ROOMS_TEXT.errorTitle,
  mapLink: 'Мапа в Google Maps, відкриється в новій вкладці',
  mapFrame: 'Карта розташування готелю',
  allCategories: 'Усі категорії',
  pastCheckIn: 'Заїзд не може бути в минулому',
  categoryField: 'Категорія',
};

/** The reason shown at the dates for a stay too far ahead or too long (the limits come from the product's variables). */
export const OUT_OF_WINDOW_REASON = `Заїзд — не пізніше ніж за ${PRODUCT_CONFIG.domain.stay.windowDays} днів від сьогодні; проживання — до ${PRODUCT_CONFIG.domain.stay.maxNights} ночей`;

/** The words of the stars of a hotel, by their number. */
export const STARS_WORDS: Readonly<Record<number, string>> = {
  4: '4 зірки',
  5: '5 зірок',
};

/** The amenities of the closed list (BKG-RES-001) as the page words them. */
export const SHOWCASE_AMENITY_WORDS: Readonly<Record<string, string>> = {
  wifi: 'Wi-Fi',
  pool: 'Басейн',
};

/** The features of a room of the closed list as a card words them. */
export const CARD_FEATURE_WORDS: Readonly<Record<string, string>> = {
  wifi: 'Wi-Fi',
  breakfast: 'Сніданок',
};

/** The words of the guests' stepper for a number of guests. */
export const GUESTS_WORDS: Readonly<Record<number, string>> = {
  1: '1 гість',
  2: '2 гості',
  3: '3 гості',
  5: '5 гостей',
};

/** The words of the rooms' stepper for each value of `domain.stay.roomsBuckets`. */
export const ROOMS_WORDS: Readonly<Record<string, string>> = {
  '1': '1 кімната',
  '2': '2 кімнати',
  '3+': '3+ кімнат',
};

/** The words the rooms' stepper shows while no bucket is chosen. */
export const ROOMS_ANY_WORDS = 'Усі кімнати';

/** The word of a hotel's unit: the rooms' filter never uses it for the number of rooms inside a unit. */
export const UNIT_WORD_PATTERN = /номер/i;

/** The count of a search: «Знайдено 3 номери». */
export const FOUND_WORDS: Readonly<Record<number, string>> = {
  1: 'Знайдено 1 номер',
  2: 'Знайдено 2 номери',
  3: 'Знайдено 3 номери',
};

/** The reviews' count with its plural for three reviews. */
export const THREE_REVIEWS_WORDS = '3 відгуки';

/** The mean of three ratings (5, 4 and 4) with one decimal, as the locale writes it. */
export const MEAN_OF_THREE_TEXT = '4,3';

/** The query keys of the stay in the page's URL. */
export enum SearchParam {
  CheckIn = 'checkIn',
  CheckOut = 'checkOut',
  Guests = 'guests',
  Rooms = 'rooms',
  Category = 'category',
}

/** The reason shown at the dates when the check-out is not after the check-in. */
export const STAY_ORDER_REASON = CHOICE_ERRORS[ChoiceSection.DateRange];

/** The error shown at the guests' stepper for a number outside the product's limits. */
export const GUESTS_INVALID_REASON = `Гостей має бути від ${PRODUCT_CONFIG.domain.stay.guestsMin} до ${PRODUCT_CONFIG.domain.stay.guestsMax}`;
