import { REVIEW_FORM_TEXT } from '@shared/models/review-form-text.constants';
import { RoomCategory } from '@shared/api/generated/api-models';
import { CATEGORY_TEXT } from '@shared/models/room-category-text.constants';
import { BookingStatus } from '@shared/api/generated/api-models';
import { BOOKING_STATE_WORDS } from '@shared/models/booking-words.constants';
import { COMMON_TEXT } from '@shared/models/common-text.constants';
import { CONFIRM_DIALOG_TEXT } from '@shared/ui/confirm-dialog/confirm-dialog.constants';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { ACCOUNT_FIELD_TEXT } from '@shared/models/account-field.constants';
import { MENU_TEXT } from '@shared/models/menu.constants';
import { BadgeVariant } from '@shared/models/badge-variant.enum';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { buildAccountError } from '@shared/validators/build-account-error.util';
import { ButtonState } from './button-state.enum';
import { FieldState } from './field-state.enum';

/** Texts of the gallery of the design system (FE-TEXT-01), in the language of `identity.locale`. */
export const DESIGN_SYSTEM_TEXT = {
  title: 'Дизайн-система',
  lead: 'Спільні компоненти продукту: кожен із варіантами й станами, як у затвердженому макеті.',
  iconButtonName: MENU_TEXT.menu,
  badgeCount: '3',
} as const;

/** The hotel the samples of the gallery are about, and the words its samples share (FE-CQ-17). */
export const SAMPLE_HOTEL_NAME = 'Forest Lodge';
export const SAMPLE_CITY = 'Яремче';
export const SAMPLE_CATEGORY = CATEGORY_TEXT[RoomCategory.Double];

/** «Готелі»: the heading of the hotels in a list of places and the first step of the breadcrumbs. */
export const HOTELS_LABEL = COMMON_TEXT.hotels;

/** «Скинути»: the action that clears what was chosen, in a filter bar and in an empty result. */
export const RESET_LABEL = COMMON_TEXT.reset;

/** The words of each variant's samples, as the template shows them. */
export const BUTTON_SAMPLE_LABEL: Record<ButtonVariant, string> = {
  [ButtonVariant.Primary]: COMMON_TEXT.search,
  [ButtonVariant.Secondary]: CONFIRM_DIALOG_TEXT.cancel,
  [ButtonVariant.Danger]: COMMON_TEXT.remove,
  [ButtonVariant.Text]: COMMON_TEXT.allHotels,
  [ButtonVariant.Icon]: MENU_TEXT.menu,
};

/** The icon a sample button carries (the icon variant is only an icon). */
export const BUTTON_SAMPLE_ICON: Record<ButtonVariant, string> = {
  [ButtonVariant.Primary]: 'search',
  [ButtonVariant.Secondary]: 'plus',
  [ButtonVariant.Danger]: 'trash',
  [ButtonVariant.Text]: 'arrow-right',
  [ButtonVariant.Icon]: 'bars',
};

/** The states of a button the gallery shows, each with the flags that draw it. */
export const BUTTON_STATES = [
  { id: ButtonState.Default, hasIcon: false, disabled: false, busy: false },
  { id: ButtonState.Hover, hasIcon: false, disabled: false, busy: false },
  { id: ButtonState.Pressed, hasIcon: false, disabled: false, busy: false },
  { id: ButtonState.Focus, hasIcon: false, disabled: false, busy: false },
  { id: ButtonState.WithIcon, hasIcon: true, disabled: false, busy: false },
  { id: ButtonState.Disabled, hasIcon: true, disabled: true, busy: false },
  { id: ButtonState.Busy, hasIcon: true, disabled: false, busy: true },
] as const;

/** The focus ring of the design's `ht-states`: what `focus-visible:` draws, drawn still. */
const FOCUS_RING = 'outline-2 outline-offset-2 outline-focus';
/** The states with a look of their own: a button in every other state is drawn by its own classes. */
const NO_FORCED_LOOK: Record<ButtonState, string> = {
  [ButtonState.Default]: '',
  [ButtonState.Hover]: '',
  [ButtonState.Pressed]: '',
  [ButtonState.Focus]: '',
  [ButtonState.WithIcon]: '',
  [ButtonState.Disabled]: '',
  [ButtonState.Busy]: '',
};

/**
 * The classes `ht-states` gives a button to draw its hover, pressed and focus still, per variant: what
 * `hover:`, `active:` and `focus-visible:` of its template draw while the user does it. A trailing `!`
 * makes them win over the variant's own, as in the design.
 */
export const BUTTON_FORCED_LOOK: Record<ButtonVariant, Record<ButtonState, string>> = {
  [ButtonVariant.Primary]: {
    ...NO_FORCED_LOOK,
    [ButtonState.Hover]: 'border-primary-hover! bg-primary-hover!',
    [ButtonState.Pressed]: 'brightness-75',
    [ButtonState.Focus]: FOCUS_RING,
  },
  [ButtonVariant.Secondary]: {
    ...NO_FORCED_LOOK,
    [ButtonState.Hover]: 'bg-primary/10!',
    [ButtonState.Pressed]: 'bg-primary/20!',
    [ButtonState.Focus]: FOCUS_RING,
  },
  [ButtonVariant.Danger]: {
    ...NO_FORCED_LOOK,
    [ButtonState.Hover]: 'bg-danger-soft!',
    [ButtonState.Pressed]: 'brightness-75',
    [ButtonState.Focus]: FOCUS_RING,
  },
  [ButtonVariant.Text]: {
    ...NO_FORCED_LOOK,
    [ButtonState.Hover]: 'bg-primary/10! no-underline!',
    [ButtonState.Pressed]: 'bg-primary/20!',
    [ButtonState.Focus]: FOCUS_RING,
  },
  [ButtonVariant.Icon]: {
    ...NO_FORCED_LOOK,
    [ButtonState.Hover]: 'bg-primary/10!',
    [ButtonState.Pressed]: 'bg-primary/20!',
    [ButtonState.Focus]: FOCUS_RING,
  },
};

/**
 * A field in focus, drawn still: what `focus-visible:` of its template draws (the border in the focus
 * colour and the ring), put on the field's input, textarea or list frame from the cell that holds it.
 */
const FIELD_FOCUS_LOOK =
  '[&_:is(input,textarea,p-select,p-multiselect)]:border-focus [&_:is(input,textarea,p-select,p-multiselect)]:outline-2 [&_:is(input,textarea,p-select,p-multiselect)]:outline-offset-2 [&_:is(input,textarea,p-select,p-multiselect)]:outline-focus';

/** The words a badge of each variant shows in its template. */
export const BADGE_SAMPLE_LABEL: Record<BadgeVariant, string> = {
  [BadgeVariant.Default]: ACCOUNT_FIELD_TEXT.emailNotConfirmed,
  [BadgeVariant.Success]: BOOKING_STATE_WORDS[BookingStatus.Confirmed],
  [BadgeVariant.Warning]: BOOKING_STATE_WORDS[BookingStatus.NeedsCall],
  [BadgeVariant.Danger]: BOOKING_STATE_WORDS[BookingStatus.Rejected],
  [BadgeVariant.Info]: BOOKING_STATE_WORDS[BookingStatus.InProgress],
  [BadgeVariant.Count]: DESIGN_SYSTEM_TEXT.badgeCount,
};

/** The icons the gallery shows by name: each a file of the brand's folder. */
export const ICON_SAMPLES = [
  'search',
  'bars',
  'eye',
  'eye-slash',
  'check',
  'times',
  'spinner',
] as const;

/** What each state of a field shows: the value it holds, whether it is off, whether it errs, and its forced look. */
export const FIELD_STATES = [
  { id: FieldState.Empty, filled: false, disabled: false, invalid: false, look: '' },
  { id: FieldState.Filled, filled: true, disabled: false, invalid: false, look: '' },
  { id: FieldState.Focus, filled: true, disabled: false, invalid: false, look: FIELD_FOCUS_LOOK },
  { id: FieldState.Error, filled: true, disabled: false, invalid: true, look: '' },
  { id: FieldState.Disabled, filled: false, disabled: true, invalid: false, look: '' },
] as const;

const TEXT_AREA_ERROR = {
  kind: 'maxLength',
  message: `Коментар — до ${PRODUCT_CONFIG.fields.longTextMaxLength} символів`,
};

/** The samples of the three fields: their words, a value, a hint and the error of the error state. */
export const FIELD_SAMPLES = {
  email: {
    label: ACCOUNT_FIELD_TEXT.email,
    hint: ACCOUNT_FIELD_TEXT.emailHint,
    value: 'olena@mail.com',
    errors: [buildAccountError(AccountErrorKind.EmailFormat)],
  },
  password: {
    label: ACCOUNT_FIELD_TEXT.password,
    hint: undefined,
    value: 'Secret#2024',
    errors: [buildAccountError(AccountErrorKind.PasswordRequirements)],
  },
  comment: {
    label: REVIEW_FORM_TEXT.comment,
    hint: undefined,
    value: 'Дякуємо за чудовий відпочинок.',
    errors: [TEXT_AREA_ERROR],
  },
} as const;
