import { FIELD_FRAME_PARTS } from '../base-text-control/base-text-control.constants';

/** Texts the choice fields share (FE-TEXT-01), in the language of `identity.locale`. */
export const CHOICE_FIELD_TEXT = {
  search: 'Пошук',
  nothingFound: 'Нічого не знайдено',
} as const;

const OPTION = 'flex min-h-control items-center px-3 text-body hover:bg-primary/10';
const CONTROL =
  'flex h-control w-full items-center justify-between gap-2 rounded-control border bg-canvas pl-3 text-body on-canvas text-text';

/**
 * The classes of the parts of `ht-select-field` and `ht-multiselect-field`, as their templates draw
 * them (`data-pt`, FE-UI-05). The library's focus is on an element inside its root, so the root's
 * focus ring reads it through `has-[:focus-visible]`.
 */
export const CHOICE_FIELD_PARTS = {
  ...FIELD_FRAME_PARTS,
  control: {
    closed: `${CONTROL} border-border group-aria-disabled:cursor-not-allowed group-aria-disabled:opacity-50 group-aria-invalid:border-danger hover:border-text has-[:focus-visible]:border-focus has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus`,
    open: `${CONTROL} border-focus outline-2 outline-offset-2 outline-focus`,
  },
  label: {
    empty: 'min-w-0 flex-1 truncate text-text-secondary',
    filled: 'min-w-0 flex-1 truncate text-text',
  },
  /** The multiselect's label sits beside the dropdown, not in a box of its own. */
  labelContainer: 'contents',
  dropdown: 'grid size-control place-items-center',
  overlay: {
    plain: 'mt-1 border border-border bg-canvas p-1 on-canvas shadow-lg',
    search: 'mt-1 border border-border bg-canvas on-canvas shadow-lg',
  },
  header: 'border-b border-border p-2',
  filterContainer: 'relative flex',
  filter:
    'h-control w-full rounded-control border border-border bg-canvas pr-10 pl-3 text-body on-canvas text-text placeholder:text-text-secondary focus-visible:border-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
  filterIconContainer:
    'pointer-events-none absolute top-0 right-0 grid size-control place-items-center',
  listContainer: {
    plain: '',
    search: 'max-h-72 overflow-y-auto p-1',
    searchPlain: 'max-h-56 overflow-y-auto p-1',
  },
  list: 'flex flex-col',
  optionGroup:
    'flex min-h-control items-center px-3 text-body-sm font-semibold text-text-secondary',
  option: {
    single: `${OPTION} aria-selected:bg-primary aria-selected:text-text-inverse`,
    singleWithIcon: `${OPTION} gap-3 aria-selected:bg-primary aria-selected:text-text-inverse`,
    multiple: `${OPTION} gap-3`,
  },
  /** The library's own checkbox of a multiselect row: the template draws a check mark instead. */
  optionCheckbox: 'hidden',
  emptyMessage: 'flex min-h-control items-center px-3 text-body text-text-secondary',
  checkMark: 'size-4',
  checkMarkBlank: 'size-4',
  optionIcon: 'size-4',
  multipleIcon: 'size-5',
} as const;

/** The library's own overlay options for a list that stays where its field is, in the flow, instead of over the page. */
export const IN_FLOW_OVERLAY = { style: { position: 'static' } } as const;

/** The library caps a list with an inline `max-height` of 200px; empty, the template's own class (`max-h-72`, `max-h-56`) decides. */
export const LIST_SCROLL_HEIGHT = '';
