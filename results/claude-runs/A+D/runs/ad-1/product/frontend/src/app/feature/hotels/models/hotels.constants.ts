import { COMMON_TEXT } from '@shared/models/field-texts.constants';
import { HotelSort } from '@shared/api/generated/api-models';
import { HOTEL_FORMS } from '@shared/models/stay-texts.constants';
import { choosePlural } from '@shared/utils/choose-plural.util';

/** User-facing text of the hotels list (FE-TEXT-01). */
export const HOTELS_TEXT = {
  title: COMMON_TEXT.allHotels,
  lead: 'Оберіть місто чи готель, дати й кількість гостей — покажемо лише ті, де є вільні номери.',
  destination: 'Місто або готель',
  anyDestination: 'Будь-яке місто',
  cities: 'Міста',
  hotels: COMMON_TEXT.hotels,
  guests: COMMON_TEXT.guests,
  find: COMMON_TEXT.find,
  found: (count: number) => `Знайдено ${choosePlural(count, HOTEL_FORMS)}`,
  sort: 'Сортування',
  priceFrom: 'Ціна за ніч від',
  priceTo: 'Ціна за ніч до',
  priceRange: 'Мінімальна ціна не може бути більшою за максимальну.',
  amenities: COMMON_TEXT.amenities,
  reset: COMMON_TEXT.reset,
  stars: (stars: number) => `${stars} із 5 зірок`,
  score: (score: number) => `Оцінка ${score.toFixed(1)}`,
  from: (price: string) => `від ${price} / ніч`,
  view: 'Переглянути',
  loading: 'Шукаємо готелі',
  empty: 'На ці умови вільних готелів немає. Змініть дати, кількість гостей або фільтри.',
  failed: COMMON_TEXT.hotelsFailed,
  retry: COMMON_TEXT.retry,
  onlyOneDate: 'Оберіть і заїзд, і виїзд — або жодної дати.',
} as const;

export const SORT_OPTIONS: readonly { label: string; value: HotelSort }[] = [
  { label: 'Спочатку популярні', value: HotelSort.PopularityDesc },
  { label: 'Спочатку дешевші', value: HotelSort.PriceAsc },
  { label: 'Спочатку дорожчі', value: HotelSort.PriceDesc },
];
