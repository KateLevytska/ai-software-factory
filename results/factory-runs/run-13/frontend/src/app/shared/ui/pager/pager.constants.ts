/** Texts of `ht-pager` (FE-TEXT-01), in the language of `identity.locale`. */
export const PAGER_TEXT = {
  navigation: 'Сторінки',
  previous: 'Попередня сторінка',
  next: 'Наступна сторінка',
  page: (page: number): string => `Сторінка ${page}`,
} as const;

const BUTTON =
  'grid size-control place-items-center rounded-control border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';
const IDLE = `${BUTTON} border-border bg-canvas on-canvas text-text hover:border-text active:bg-primary/20`;

/** The classes of the parts of `ht-pager`, as its template draws them (`data-pt`, FE-UI-05). */
export const PAGER_PARTS = {
  root: 'flex items-center justify-center gap-1',
  prev: `${IDLE} disabled:cursor-not-allowed disabled:opacity-50`,
  next: `${IDLE} disabled:cursor-not-allowed disabled:opacity-50`,
  pages: 'flex items-center gap-1',
  /** A page that is not the current one. */
  page: `${IDLE} text-body aria-[current=page]:border-primary aria-[current=page]:bg-primary aria-[current=page]:text-text-inverse`,
  /** The current page: filled, its number readable. */
  pageCurrent: `${BUTTON} border-primary bg-primary text-body font-semibold text-text-inverse`,
  icon: 'size-4',
} as const;
