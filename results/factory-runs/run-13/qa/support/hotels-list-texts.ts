import { PRODUCT_CONFIG } from './product.ts';

/** The words of the hotels list at /hotels (docs/design/screens/hotels.md) that the gallery's samples do not hold. */
export const HOTELS_TEXT = {
  heading: 'Усі готелі',
  signInLink: 'Увійти',
  destination: 'Місто або готель',
  dates: 'Заїзд — виїзд',
  datePanel: 'Дати перебування',
  nextMonth: 'Наступний місяць',
  guests: 'Гості',
  more: 'Більше',
  less: 'Менше',
  search: 'Знайти',
  sort: 'Сортування',
  sortPopularity: 'За популярністю',
  sortPriceUp: 'Ціна: від низької',
  sortPriceDown: 'Ціна: від високої',
  price: 'Ціна за ніч',
  priceFrom: 'Від',
  priceTo: 'До',
  apply: 'Застосувати',
  amenities: 'Зручності',
  filters: 'Фільтри',
  reset: 'Скинути',
  pager: 'Сторінки',
  emptyTitle: 'Готелів не знайдено',
  emptyHint: 'Змініть місто, дати, кількість гостей або фільтри',
  errorTitle: 'Не вдалося завантажити готелі',
  retry: 'Повторити',
  loading: 'Шукаємо готелі',
  view: 'Переглянути',
  priceReason: 'Ціна «від» не може бути більшою за «до»',
} as const;

/** The query parameters of the list: everything chosen is in the address. */
export enum ListParam {
  City = 'city',
  HotelId = 'hotelId',
  CheckIn = 'checkIn',
  CheckOut = 'checkOut',
  Guests = 'guests',
  PriceFrom = 'priceFrom',
  PriceTo = 'priceTo',
  Amenities = 'amenities',
  Sort = 'sort',
  Page = 'page',
}

/** The words of the amenities the tests choose. */
export const AMENITY_WORDS = {
  wifi: 'Wi-Fi',
  pool: 'Басейн',
  spa: 'Спа',
  parking: 'Паркінг',
} as const;

/** The most amenities a card shows. */
export const CARD_AMENITIES_MAX = 2;

/** The reason under the dates when the stay is outside the booking window or too long: both limits, as the product's variables give them. */
export function buildStayReason(): RegExp {
  const { windowDays, maxNights } = PRODUCT_CONFIG.domain.stay;
  return new RegExp(`${windowDays}.*${maxNights}`);
}

/** «Знайдено N <hotels>» with the words of the count's plural, any space the page writes as a non-breaking one. */
export function buildFoundPattern(total: number, words: string): RegExp {
  return new RegExp(`Знайдено\\s${total}\\s${words}`);
}

/** The nights of the stays the list tests search. */
export const SEARCH_NIGHTS = 2;
