import { GallerySection } from './design-system-texts.ts';

/** The six sections F-10 adds to the gallery. */
export const SEARCH_STATE_SECTIONS = [
  GallerySection.SearchPanel,
  GallerySection.FilterBar,
  GallerySection.EmptyState,
  GallerySection.ErrorState,
  GallerySection.Preloader,
  GallerySection.SkeletonCard,
] as const;

/** The samples of ht-search-panel in the gallery's order: the first and the last are the two variants, the middle two show a slot in another state. */
export enum SearchSample {
  Default,
  DatesError,
  Busy,
  Rooms,
}

export const SEARCH_SAMPLE_NAMES = ['default', 'dates-error', 'busy', 'rooms'] as const;

export const SEARCH_FIELD_NAMES = {
  destination: 'Місто або готель',
  dates: 'Дати проживання',
  guests: 'Гості',
  rooms: 'Кількість номерів',
  category: 'Категорія',
} as const;

export const SEARCH_ACTION = 'Знайти';
export const STEPPER_LESS = 'Менше';
export const STEPPER_MORE = 'Більше';
export const GUESTS_DEFAULT_TEXT = '2 гості';
export const ROOMS_DEFAULT_TEXT = '1 номер';
export const ROOMS_AFTER_MORE_TEXT = '2 номери';
export const DATES_PLACEHOLDER = 'Заїзд — виїзд';

/** The filter bar's samples in the gallery's order and what its trigger says of them. */
export const FILTER_SAMPLES = [
  { variant: 'default', expanded: 'false' },
  { variant: 'open', expanded: 'true' },
] as const;

export const FILTERS_TRIGGER = 'Фільтри';
export const FILTER_AMENITIES = 'Зручності';
export const FILTER_RESET = 'Скинути';

/** The empty state's samples: its heading, its hint and whether it holds an action. */
export const EMPTY_TITLE = 'Нічого не знайдено';
export const EMPTY_HINT = 'Змініть дати, кількість гостей або фільтри — і спробуйте ще раз.';
export const EMPTY_SAMPLES = [
  { variant: 'default', action: null },
  { variant: 'with-action', action: FILTER_RESET },
] as const;

export const ERROR_TITLE = 'Не вдалося завантажити';
export const ERROR_HINT = "Перевірте з'єднання й повторіть спробу.";
export const ERROR_RETRY = 'Повторити';

export const PRELOADER_LABEL = 'Завантаження';

/** The skeleton card's variants components.md lists (default, room and photo from F-10; desk from D-08, row from D-09), in the gallery's order. */
export const SKELETON_VARIANTS = ['default', 'room', 'photo', 'desk', 'row'] as const;

/** Every sample heading (an h3) the six sections draw for the variants and states components.md lists for F-10. */
export const SAMPLE_HEADINGS = [
  ...SEARCH_SAMPLE_NAMES.map(name => ({ section: GallerySection.SearchPanel, name })),
  ...FILTER_SAMPLES.map(sample => ({ section: GallerySection.FilterBar, name: sample.variant })),
  ...EMPTY_SAMPLES.map(sample => ({ section: GallerySection.EmptyState, name: sample.variant })),
  { section: GallerySection.ErrorState, name: 'default' },
  { section: GallerySection.Preloader, name: 'loading' },
  ...SKELETON_VARIANTS.map(name => ({ section: GallerySection.SkeletonCard, name })),
] as const;
