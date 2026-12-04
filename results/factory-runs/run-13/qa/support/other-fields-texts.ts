import { GallerySection } from './design-system-texts.ts';
import { PRODUCT_CONFIG } from './product.ts';

/** The states and variants each section draws (components.md), in the gallery's order. */
export const SECTION_STATES = [
  { section: GallerySection.Checkbox, states: ['unchecked', 'checked', 'focus', 'disabled'] },
  {
    section: GallerySection.Stepper,
    states: ['default', 'at-min', 'at-max', 'error', 'disabled'],
  },
  {
    section: GallerySection.NumberField,
    states: ['empty', 'filled', 'focus', 'error', 'disabled'],
  },
  { section: GallerySection.CodeField, states: ['empty', 'filled', 'focus', 'error', 'disabled'] },
  { section: GallerySection.Rating, states: ['none', 'low', 'chosen'] },
  { section: GallerySection.Requirements, states: ['none', 'some', 'all'] },
  { section: GallerySection.Strength, states: ['weak', 'medium', 'strong'] },
] as const;

export const CHECKBOX_LABEL = "Запам'ятати мене";

export const STEPPER_LABEL = 'Гості';
export const STEPPER_MINUS = 'Менше';
export const STEPPER_PLUS = 'Більше';
/** The order the stepper's states stand in the gallery. */
export enum StepperState {
  Default = 0,
  AtMin = 1,
  AtMax = 2,
  Error = 3,
  Disabled = 4,
}
export const STEPPER_ERROR_TEXT = `Гостей: від ${PRODUCT_CONFIG.domain.stay.guestsMin} до ${PRODUCT_CONFIG.domain.stay.guestsMax}`;
/** The stepper's starting value in its default state. */
export const STEPPER_START = 2;

/** Values of the guests stepper and the exact text its middle shows, one of each plural form and the teens. */
export const STEPPER_PLURALS = [
  { count: 1, text: '1 гість' },
  { count: 2, text: '2 гості' },
  { count: 4, text: '4 гості' },
  { count: 5, text: '5 гостей' },
  { count: 11, text: '11 гостей' },
  { count: 12, text: '12 гостей' },
  { count: 14, text: '14 гостей' },
  { count: 15, text: '15 гостей' },
] as const;

export const NUMBER_LABEL = 'Площа номера';
export const NUMBER_FILLED_VALUE = '25 м²';
export const NUMBER_ERROR_TEXT = 'Вкажіть площу числом, більшою за нуль';
/** Values typed into the area field and what it shows once it is left: the unit follows the number. */
export const NUMBER_TYPED = [
  { typed: '7', shown: '7 м²' },
  { typed: '40', shown: '40 м²' },
  { typed: '99999', shown: '99 999 м²' },
] as const;

export const CODE_GROUP_LABEL = 'Код із листа';
export const CODE_CELL_COUNT = PRODUCT_CONFIG.accounts.confirmationCodeDigits;
export const CODE_ERROR_TEXT = `Невірний код — введіть ${CODE_CELL_COUNT} цифр з листа`;
/** The order the code field's states stand in the gallery. */
export enum CodeState {
  Empty = 0,
  Filled = 1,
  Focus = 2,
  Error = 3,
  Disabled = 4,
}

/** Builds a code of `CODE_CELL_COUNT` digits that no sample of the gallery holds. */
export function buildPastedCode(): string {
  return '8035'.padEnd(CODE_CELL_COUNT, '9').slice(0, CODE_CELL_COUNT);
}

export const RATING_GROUP_LABEL = 'Оцінка';
/** The order the rating's variants stand in the gallery. */
export enum RatingState {
  None = 0,
  Low = 1,
  Chosen = 2,
}
export const RATING_CHOSEN_VALUE = 4;
export const RATING_LOW_HINT =
  'Шкода, що відпочинок не вдався. Розкажіть, що саме — це допоможе готелю.';

/** The accessible name of the star with this number. */
export function buildStarName(star: number): string {
  return `${star} із ${PRODUCT_CONFIG.fields.ratingMax}`;
}

export const REQUIREMENTS_LABEL = 'Вимоги до пароля';
/** The requirements in the order they are listed. */
export const REQUIREMENT_ITEMS = [
  'Велика латинська літера',
  'Мала латинська літера',
  'Цифра',
  'Спецсимвол',
  `${PRODUCT_CONFIG.accounts.password.minLength}–${PRODUCT_CONFIG.accounts.password.maxLength} символів`,
] as const;
/** Which of the requirements each state marks as met, in the order of REQUIREMENT_ITEMS. */
export const REQUIREMENT_STATES = [
  { state: 'none', met: [false, false, false, false, false] },
  { state: 'some', met: [true, true, false, false, true] },
  { state: 'all', met: [true, true, true, true, true] },
] as const;

export const STRENGTH_LABEL = 'Надійність пароля';
export const STRENGTH_SEGMENTS = 8;
/** The meter of each strength: its points of 8 and its word (weak ≤ 2, medium 3–6, strong ≥ 7). */
export const STRENGTH_LEVELS = [
  { state: 'weak', points: 2, word: 'Слабкий' },
  { state: 'medium', points: 6, word: 'Середній' },
  { state: 'strong', points: 8, word: 'Сильний' },
] as const;

/** A pattern for a value the field writes with non-breaking spaces (the unit, the thousands): any space reads as one. */
export function buildValuePattern(text: string): RegExp {
  return new RegExp(`^${text.replaceAll(' ', '[\\s\\u00a0\\u202f]')}$`);
}

/** The text the guests stepper shows for a count, read from its plural table. */
export function buildStepperText(count: number): string {
  const row = STEPPER_PLURALS.find(entry => entry.count === count);
  if (!row) throw new Error(`STEPPER_PLURALS has no row for ${count}`);
  return row.text;
}
