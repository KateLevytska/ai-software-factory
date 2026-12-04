/** The sections of the gallery that F-04 adds at /design-system: one per component, named as its tag. */
export enum ChoiceSection {
  Select = 'ht-select-field',
  Multiselect = 'ht-multiselect-field',
  DateRange = 'ht-date-range-field',
}

/**
 * The states each choice field is drawn in, in the gallery's order; the index of a state is the
 * place of its field among the fields of the same label in its section.
 */
export enum ChoiceState {
  Empty = 'empty',
  Filled = 'filled',
  Focus = 'focus',
  Error = 'error',
  Disabled = 'disabled',
  Open = 'open',
}

export const CHOICE_STATES = [
  ChoiceState.Empty,
  ChoiceState.Filled,
  ChoiceState.Focus,
  ChoiceState.Error,
  ChoiceState.Disabled,
  ChoiceState.Open,
];

/** The accessible name of the field of each section. */
export const CHOICE_LABELS: Record<ChoiceSection, string> = {
  [ChoiceSection.Select]: 'Категорія',
  [ChoiceSection.Multiselect]: 'Зручності',
  [ChoiceSection.DateRange]: 'Дати проживання',
};

/** The error line each section's error state shows (and the field's accessible description). */
export const CHOICE_ERRORS: Record<ChoiceSection, string> = {
  [ChoiceSection.Select]: 'Оберіть значення зі списку',
  [ChoiceSection.Multiselect]: 'Оберіть значення зі списку',
  [ChoiceSection.DateRange]: 'Дата виїзду має бути пізніше за дату заїзду',
};

/** The variants of the select the gallery shows besides its states (components.md: `search`, a long list). */
export enum SelectVariant {
  Search = 'search',
  SearchPlain = 'search-plain',
  SearchEmpty = 'search-empty',
}

export const SELECT_OPTIONS = ['Одномісний', 'Двомісний', 'Люкс'];
export const SELECT_FILLED_VALUE = 'Двомісний';

export const SEARCH_LABEL = 'Місто або готель';
export const SEARCH_BOX = 'Пошук міста або готелю';
export const SEARCH_GROUPS = ['Міста', 'Готелі'];
export const SEARCH_CITIES = ['Яремче', 'Львів'];
export const SEARCH_HOTELS = ['Forest Lodge · Яремче', 'City Garden · Львів'];
export const SEARCH_NOTHING_FOUND = 'Нічого не знайдено';

export const PLAIN_LABEL = 'Часовий пояс';
export const PLAIN_BOX = 'Пошук часового поясу';
export const PLAIN_OPTIONS = ['Europe/Berlin', 'Europe/Kyiv', 'Europe/London'];

export const MULTISELECT_OPTIONS = ['Wi-Fi', 'Паркінг', 'Басейн'];
export const MULTISELECT_FILLED_VALUE = 'Wi-Fi, Паркінг';

export const DATE_PLACEHOLDER = 'Заїзд — виїзд';
export const DATE_PANEL_NAME = 'Дати перебування';
export const DATE_PICK_PROMPT = 'Оберіть заїзд і виїзд';
export const DATE_CLEAR = 'Очистити';
export const DATE_APPLY = 'Застосувати';
export const DATE_PREVIOUS_MONTH = 'Попередній місяць';

/** The sample range the gallery's filled and open date fields hold (components.md: «10 гру – 13 гру»). */
export const DATE_SAMPLE_START = 10;
export const DATE_SAMPLE_END = 13;
export const DATE_SAMPLE_NIGHTS = 3;

/** The accessible name of a day of the calendar: «Четвер, Грудень 10, 2026». */
export const DAY_NAME = / \d{1,2}, \d{4}$/;

/** The states whose multiselect holds the sample values (the empty and the disabled one hold none), in the gallery's order. */
export const MULTISELECT_VALUE_STATES = [
  ChoiceState.Filled,
  ChoiceState.Focus,
  ChoiceState.Error,
  ChoiceState.Open,
];
export const DATE_NEXT_MONTH = 'Наступний місяць';
