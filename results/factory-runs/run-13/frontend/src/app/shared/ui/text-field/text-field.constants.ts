import {
  FIELD_CONTROL_STATES,
  FIELD_FRAME_PARTS,
} from '../base-text-control/base-text-control.constants';

/** The classes of the parts of `ht-text-field`, as its template draws them (FE-UI-05). */
export const TEXT_FIELD_PARTS = {
  ...FIELD_FRAME_PARTS,
  /** The white frame is the label's own surface (DEF-DS-05): the words over the empty input lie on it, so on the scrim they are measured against white, not against the photo. */
  label: FIELD_FRAME_PARTS.surfaceColumn,
  control: `peer h-control w-full rounded-control border border-border bg-canvas px-3 text-body on-canvas text-text ${FIELD_CONTROL_STATES}`,
  /** The label inside the empty frame: it goes once the field has a value. */
  overlay:
    'pointer-events-none absolute inset-x-3 top-0 flex h-control items-center truncate text-body on-canvas text-text-secondary peer-[:not(:placeholder-shown)]:hidden',
} as const;
