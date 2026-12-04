import { COMMON_TEXT } from '@shared/models/common-text.constants';
import { FIELD_FRAME_PARTS } from '../base-text-control/base-text-control.constants';

/** Texts of `ht-stepper-field` (FE-TEXT-01), in the language of `identity.locale`. */
export const STEPPER_FIELD_TEXT = {
  less: 'Менше',
  more: COMMON_TEXT.more,
} as const;

/** A count whose plural category is «many» in the locales the product speaks: the noun of «3 and more» (a number written with a plus). */
export const STEPPER_PLUS_COUNT = 5;

const STEP_BUTTON =
  'grid size-control shrink-0 place-items-center rounded-control border border-border bg-canvas on-canvas text-text hover:border-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-primary/20 disabled:cursor-not-allowed disabled:opacity-50';

/** The classes of the parts of `ht-stepper-field`, as its template draws them (FE-UI-05). */
export const STEPPER_FIELD_PARTS = {
  ...FIELD_FRAME_PARTS,
  group: 'flex',
  button: STEP_BUTTON,
  icon: 'size-4',
  value:
    'flex h-control min-w-0 flex-1 items-center justify-center border-y border-border bg-canvas px-3 text-body on-canvas text-text',
} as const;
