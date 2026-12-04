import {
  FIELD_CONTROL_STATES,
  FIELD_FRAME_PARTS,
} from '../base-text-control/base-text-control.constants';

/** The classes of the parts of `ht-text-area`, as its template draws them (FE-UI-05). */
export const TEXT_AREA_PARTS = {
  root: FIELD_FRAME_PARTS.root,
  srLabel: FIELD_FRAME_PARTS.srLabel,
  label: FIELD_FRAME_PARTS.surfaceColumn,
  control: `peer min-h-28 w-full resize-none rounded-control border border-border bg-canvas px-3 py-2 text-body on-canvas text-text ${FIELD_CONTROL_STATES}`,
  /** The label inside the empty frame: it goes once the field has a value. */
  overlay:
    'pointer-events-none absolute inset-x-3 top-2 text-body text-text-secondary peer-[:not(:placeholder-shown)]:hidden',
  /** The line under the frame: the hint or the error on the left, the counter on the right. */
  line: 'flex min-h-5 justify-between gap-2 text-body-sm',
  hint: 'text-text-secondary group-aria-invalid:hidden',
  error: 'hidden text-danger group-aria-invalid:block',
  count: 'ml-auto text-text-secondary',
} as const;
