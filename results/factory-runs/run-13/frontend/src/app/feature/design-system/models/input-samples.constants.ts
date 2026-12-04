import { REVIEW_FORM_TEXT } from '@shared/models/review-form-text.constants';
import { COMMON_TEXT } from '@shared/models/common-text.constants';
import { CODE_STEP_TEXT } from '@shared/models/code-step.constants';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { GUEST_WORDS } from '@shared/models/guest-words.constants';

const CODE_DIGITS = PRODUCT_CONFIG.accounts.confirmationCodeDigits;
const { guestsMin, guestsMax } = PRODUCT_CONFIG.domain.stay;

/** The samples of the stepper, the number, the code and the rating: their words, a value and the error of the error state (the design's templates). */
export const INPUT_SAMPLES = {
  stepper: {
    label: COMMON_TEXT.guests,
    min: guestsMin,
    max: guestsMax,
    units: GUEST_WORDS,
    value: 2,
    errors: [{ kind: 'range', message: `Гостей: від ${guestsMin} до ${guestsMax}` }],
  },
  number: {
    label: 'Площа номера',
    units: 'м²',
    value: 25,
    errors: [{ kind: 'required', message: 'Вкажіть площу числом, більшою за нуль' }],
  },
  code: {
    label: CODE_STEP_TEXT.label,
    hint: `Код з ${CODE_DIGITS} цифр надіслано на olena@mail.com`,
    value: '123456'.slice(0, CODE_DIGITS),
    errors: [{ kind: 'code', message: `Невірний код — введіть ${CODE_DIGITS} цифр з листа` }],
  },
  rating: {
    label: REVIEW_FORM_TEXT.rating,
    low: 2,
    chosen: 4,
    lowHint: REVIEW_FORM_TEXT.apology,
  },
} as const;

/** The words of the checkbox in its template. */
export const CHECKBOX_SAMPLE_LABEL = "Запам'ятати мене";

/** The passwords the live list and the meter show, from none of the requirements to all of them. */
export const PASSWORD_SAMPLES = {
  none: '',
  partial: 'Abcdefgh',
  all: 'Abcdefg1#',
  weak: 'abcd',
  medium: 'Xk7#mnbv',
  strong: 'Xk7#mnbvQw9!zT2$',
} as const;

/** A box in focus, drawn still: what `peer-focus-visible:` of its template draws on the box. */
const CHECKBOX_FOCUS_LOOK = '[&_div]:outline-2 [&_div]:outline-offset-2 [&_div]:outline-focus';

/** The states of the stepper the gallery shows: its value and the limit it stands at. */
export const STEPPER_STATES = [
  { id: 'default', value: 2, invalid: false, disabled: false },
  { id: 'at-min', value: guestsMin, invalid: false, disabled: false },
  { id: 'at-max', value: guestsMax, invalid: false, disabled: false },
  { id: 'error', value: 2, invalid: true, disabled: false },
  { id: 'disabled', value: 2, invalid: false, disabled: true },
] as const;

/** The states of the checkbox: unchecked, checked, focus, disabled. */
export const CHECKBOX_STATES = [
  { id: 'unchecked', checked: false, disabled: false, look: '' },
  { id: 'checked', checked: true, disabled: false, look: '' },
  { id: 'focus', checked: false, disabled: false, look: CHECKBOX_FOCUS_LOOK },
  { id: 'disabled', checked: false, disabled: true, look: '' },
] as const;
