import { HotelSort } from '@shared/api/generated/api-models';
import { COMMON_TEXT } from '@shared/models/common-text.constants';
import { DATE_RANGE_TEXT } from '@shared/ui/date-range-field/date-range-field.constants';
import { AMENITY_ENTRIES } from '@shared/models/amenity-entries.constants';
import type { SelectOption } from '@shared/models/select-option.model';

/** Texts of the hotels list (FE-TEXT-01), in the language of `identity.locale`. */
export const HOTELS_TEXT = {
  lead: 'Знайдіть місце для відпочинку',
  title: COMMON_TEXT.allHotels,
  destination: COMMON_TEXT.destination,
  dates: DATE_RANGE_TEXT.placeholder,
  guests: COMMON_TEXT.guests,
  search: COMMON_TEXT.search,
  found: (hotels: string): string => `Знайдено ${hotels}`,
  sort: 'Сортування',
  amenities: COMMON_TEXT.amenities,
  reset: COMMON_TEXT.reset,
  retry: COMMON_TEXT.retry,
  cities: COMMON_TEXT.cities,
  hotels: COMMON_TEXT.hotels,
  loading: 'Шукаємо готелі',
  view: COMMON_TEXT.view,
  viewHotel: (name: string): string => [COMMON_TEXT.view, name].join(' '),
  emptyTitle: 'Готелів не знайдено',
  emptyHint: 'Змініть місто, дати, кількість гостей або фільтри — чи скиньте всі умови пошуку.',
  errorTitle: COMMON_TEXT.hotelsLoadFailed,
  errorHint: COMMON_TEXT.searchErrorHint,
  guestsInvalid: COMMON_TEXT.guestsInvalid,
  destinationInvalid: 'Оберіть місто або готель зі списку',
  destinationsFailed: 'Не вдалося завантажити міста й готелі — оновіть сторінку, щоб обрати місце',
} as const;

/** The sort's choices and their words. */
export const SORT_OPTIONS: readonly SelectOption[] = [
  { value: HotelSort.PopularityDesc, label: 'За популярністю' },
  { value: HotelSort.PriceAsc, label: 'Ціна: від низької' },
  { value: HotelSort.PriceDesc, label: 'Ціна: від високої' },
];

/** The amenities to filter by: each with its icon and word, from the one table of the product (FE-CQ-05). */
export const AMENITY_OPTIONS: readonly SelectOption[] = Object.entries(AMENITY_ENTRIES).map(
  ([value, entry]) => ({ value, label: entry.label, icon: entry.icon })
);
