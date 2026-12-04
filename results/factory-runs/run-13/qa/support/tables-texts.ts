import { GallerySection } from './design-system-texts.ts';

/** The three sections F-09 adds to the gallery. */
export const TABLE_SECTIONS = [
  GallerySection.Tabs,
  GallerySection.Pager,
  GallerySection.DataTable,
] as const;

/** Each variant of ht-tabs (components.md) in the gallery's order: its tab list's name, its tabs and the chosen one. */
export const TAB_VARIANTS = [
  {
    variant: 'default',
    listName: 'Розділи',
    tabs: ['Майбутні', 'Минулі', 'Скасовані'],
    chosen: 'Майбутні',
  },
  {
    variant: 'past',
    listName: 'Мої бронювання',
    tabs: ['Майбутні', 'Минулі', 'Скасовані'],
    chosen: 'Минулі',
  },
  {
    variant: 'cancelled',
    listName: 'Мої бронювання',
    tabs: ['Майбутні', 'Минулі', 'Скасовані'],
    chosen: 'Скасовані',
  },
  {
    variant: 'staff',
    listName: 'Розділи співробітників',
    tabs: ['Співробітники', 'Архів'],
    chosen: 'Співробітники',
  },
  {
    variant: 'archive',
    listName: 'Розділи співробітників',
    tabs: ['Співробітники', 'Архів'],
    chosen: 'Архів',
  },
] as const;

/** The tab strip the keyboard tests drive: the first sample, three tabs, the first chosen. */
export const TAB_STRIP = { index: 0, tabs: ['Майбутні', 'Минулі', 'Скасовані'] } as const;

export const PAGER_NAME = 'Сторінки';
export const PAGER_PREVIOUS = 'Попередня сторінка';
export const PAGER_NEXT = 'Наступна сторінка';

/** The accessible names of the page buttons of a pager, by page number. */
export const PAGE_NAMES = {
  first: 'Сторінка 1',
  second: 'Сторінка 2',
  third: 'Сторінка 3',
  fourth: 'Сторінка 4',
  fifth: 'Сторінка 5',
  sixth: 'Сторінка 6',
  seventh: 'Сторінка 7',
  eighth: 'Сторінка 8',
  ninth: 'Сторінка 9',
} as const;

/** Each variant of ht-pager in the gallery's order: the pages it lists, the current one and which arrow is disabled. */
export const PAGER_VARIANTS = [
  {
    variant: 'перша сторінка',
    pages: [PAGE_NAMES.first, PAGE_NAMES.second, PAGE_NAMES.third],
    current: PAGE_NAMES.first,
    disabled: PAGER_PREVIOUS,
  },
  {
    variant: 'остання сторінка',
    pages: [PAGE_NAMES.first, PAGE_NAMES.second, PAGE_NAMES.third],
    current: PAGE_NAMES.third,
    disabled: PAGER_NEXT,
  },
  {
    variant: 'багато сторінок',
    pages: [
      PAGE_NAMES.fourth,
      PAGE_NAMES.fifth,
      PAGE_NAMES.sixth,
      PAGE_NAMES.seventh,
      PAGE_NAMES.eighth,
    ],
    current: PAGE_NAMES.sixth,
    disabled: null,
  },
] as const;

/** The pages the long pager lists after one press of «Наступна сторінка»: the window moves with the current page. */
export const LONG_PAGER_AFTER_NEXT = {
  pages: [
    PAGE_NAMES.fifth,
    PAGE_NAMES.sixth,
    PAGE_NAMES.seventh,
    PAGE_NAMES.eighth,
    PAGE_NAMES.ninth,
  ],
  current: PAGE_NAMES.seventh,
} as const;

export const TABLE_VARIANTS = ['default', 'selected', 'archive', 'loading'] as const;

export const TABLE_COLUMNS = [
  "Ім'я",
  'Електронна пошта',
  'Роль',
  'Готель',
  'Додано',
  'Статус',
  'Останній вхід',
] as const;

export const SELECT_ALL_NAME = 'Обрати всі рядки';
export const LOADING_LABEL = 'Завантаження співробітників';

/** The sortable columns of the staff table and the sort the default sample starts with: the name, ascending. */
export const SORT_COLUMNS = { name: "Ім'я", added: 'Додано', lastSignIn: 'Останній вхід' } as const;

export enum SortState {
  Ascending = 'ascending',
  Descending = 'descending',
  None = 'none',
}

/** The people of the default table, top to bottom, with the first sample row's marked «(ви)». */
export const TABLE_PEOPLE = [
  { name: 'Олена Мельник', cellText: 'Олена Мельник (ви)', email: 'olena.melnyk@mail.com' },
  { name: 'Марія Коваль', cellText: 'Марія Коваль', email: 'maria@mail.com' },
  { name: 'Андрій Бойко', cellText: 'Андрій Бойко', email: 'andriy@mail.com' },
  { name: 'new.staff@mail.com', cellText: 'Ще не вказано', email: 'new.staff@mail.com' },
] as const;

/** The rows the «selected» sample holds chosen: Марія Коваль and Андрій Бойко. */
export const SELECTED_SAMPLE_PEOPLE = ['Марія Коваль', 'Андрій Бойко'];

export function buildSelectRowName(person: string): string {
  return `Обрати ${person}`;
}

/** The archive sample's people. */
export const ARCHIVE_PEOPLE = ['Ігор Савчук', 'Оксана Гринь'];

/** The order of the table samples in the gallery; the loading sample draws no table. */
export enum TableIndex {
  Default,
  Selected,
  Archive,
}
