import { FIELD_FRAME_PARTS } from '../base-text-control/base-text-control.constants';

/** Texts of `ht-code-field` (FE-TEXT-01), in the language of `identity.locale`. */
export const CODE_FIELD_TEXT = {
  /** The accessible name of one box of the code, counted from 1. */
  digit: (position: number) => `Цифра ${position}`,
} as const;

/** The classes of the parts of `ht-code-field`, as its template draws them (`data-pt`, FE-UI-05). */
export const CODE_FIELD_PARTS = {
  ...FIELD_FRAME_PARTS,
  /** The library's root: the boxes in a row. */
  group: 'flex gap-2',
  cell: 'h-control min-w-0 flex-1 rounded-control border border-border bg-canvas text-center text-body on-canvas text-text group-aria-invalid:border-danger hover:border-text focus-visible:border-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
} as const;
