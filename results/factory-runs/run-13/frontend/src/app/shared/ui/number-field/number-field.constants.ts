import {
  FIELD_CONTROL_STATES,
  FIELD_FRAME_PARTS,
} from '../base-text-control/base-text-control.constants';

/** The classes of the parts of `ht-number-field`, as its template draws them (`data-pt`, FE-UI-05). */
export const NUMBER_FIELD_PARTS = {
  ...FIELD_FRAME_PARTS,
  label: 'flex flex-col',
  /** The frame the library's input and the words over it lie in. */
  frame: FIELD_FRAME_PARTS.surface,
  control: `h-control w-full rounded-control border border-border bg-canvas px-3 text-body on-canvas text-text ${FIELD_CONTROL_STATES}`,
  /** The label inside the empty frame: it goes once the field has a value. */
  overlay:
    'pointer-events-none absolute inset-x-3 top-0 flex h-control items-center truncate text-body text-text-secondary',
} as const;
