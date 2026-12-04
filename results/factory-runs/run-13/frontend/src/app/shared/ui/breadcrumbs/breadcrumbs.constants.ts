/** Texts of `ht-breadcrumbs` (FE-TEXT-01), in the language of `identity.locale`. */
export const BREADCRUMBS_TEXT = {
  navigation: 'Навігація сторінкою',
} as const;

/** The classes of the parts of `ht-breadcrumbs`, as its template draws them (`data-pt`, FE-UI-05). */
export const BREADCRUMBS_PARTS = {
  list: 'flex flex-wrap items-center gap-1 text-body-sm text-text-secondary',
  item: 'flex items-center gap-1',
  /** The last step is the page itself, in the text colour. */
  itemCurrent: 'flex items-center gap-1 text-text',
  itemLink:
    'inline-flex min-h-6 items-center text-link underline underline-offset-4 hover:no-underline focus-visible:outline-2 focus-visible:outline-focus',
  separator: 'flex',
  separatorIcon: 'size-3',
} as const;
