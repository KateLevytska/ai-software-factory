import {
  FIELD_CONTROL_STATES,
  FIELD_FRAME_PARTS,
} from '../base-text-control/base-text-control.constants';

/** Texts of the password field's toggle (FE-TEXT-01, DEF-FLD-03), in the language of `identity.locale`. */
export const PASSWORD_FIELD_TEXT = {
  showPassword: 'Показати пароль',
  hidePassword: 'Приховати пароль',
} as const;

/** The classes of the parts of `ht-password-field`, as its template draws them (FE-UI-05). */
export const PASSWORD_FIELD_PARTS = {
  ...FIELD_FRAME_PARTS,
  label: 'flex flex-col',
  /** The white frame is its own surface (DEF-DS-05): the words over the empty input lie on it, so on the scrim they are measured against white, not against the photo. */
  frame: FIELD_FRAME_PARTS.surface,
  control: `peer h-control w-full rounded-control border border-border bg-canvas pr-12 pl-3 text-body on-canvas text-text ${FIELD_CONTROL_STATES}`,
  /** The label inside the empty frame: it goes once the field has a value. */
  overlay:
    'pointer-events-none absolute inset-y-0 right-12 left-3 flex items-center truncate text-body on-canvas text-text-secondary peer-[:not(:placeholder-shown)]:hidden',
  /** The show/hide button: there only once the root carries `data-filled`. */
  toggle:
    'absolute top-0 right-0 hidden size-control place-items-center rounded-control on-canvas text-text group-data-[filled]:grid hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-primary/20',
} as const;
