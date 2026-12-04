import { AccountRole } from './accounts.ts';
import { ROLE_WORD } from './header-texts.ts';
import { INVALID_PHONES } from './profile.ts';
import { REGISTER_TEXT } from './register-texts.ts';
import { INVALID_PERSON_NAMES } from './registration.ts';

/** The words of the profile page `/profile` in the product's language (uk-UA), as the approved design writes them (profile.md, section 9). */
export const PROFILE_TEXT = {
  heading: 'Мій профіль',
  firstNameLabel: REGISTER_TEXT.firstNameLabel,
  lastNameLabel: REGISTER_TEXT.lastNameLabel,
  phoneLabel: 'Телефон',
  phoneInvalid: 'Телефон у форматі +380XXXXXXXXX',
  changePhotoName: 'Змінити фото',
  openDialogName: 'Змінити пароль',
  saveName: 'Зберегти',
  savedTitle: 'Дані збережено',
  emailConfirmed: 'Email підтверджено',
  emailNotConfirmed: 'Не підтверджено',
  photoWrongType: 'Фото має бути у форматі JPG, PNG або WebP — оберіть інший файл',
  bookingsHeading: 'Мої бронювання',
  currentLabel: 'Поточний пароль',
  newLabel: 'Новий пароль',
  confirmationLabel: REGISTER_TEXT.confirmationLabel,
  dialogSubmitName: 'Змінити',
  cancelName: 'Скасувати',
  changedTitle: 'Пароль змінено',
  wrongCurrentReason: 'Поточний пароль невірний — перевірте його й спробуйте ще раз',
  confirmationMismatch: REGISTER_TEXT.confirmationMismatch,
};

/** The line with the name and, in brackets, the role: the heading of the card and the line of the user menu. */
export function buildNameWithRole(
  names: { firstName: string; lastName: string },
  role: AccountRole
): string {
  return `${names.firstName} ${names.lastName} (${ROLE_WORD[role]})`;
}

/** The initials of the avatar: the first letters of the first and last name. */
export function buildInitials(names: { firstName: string; lastName: string }): string {
  return `${names.firstName.charAt(0)}${names.lastName.charAt(0)}`;
}

/** The row at a place of a table of cases; throws when the table has none, so that a changed table fails loudly. */
export function takeRowAt<Row>(rows: Row[], place: number): Row {
  const row = rows[place];
  if (row === undefined) throw new Error(`the table has no row at ${place}`);
  return row;
}

/** The places of the rows used: the name with a digit and the one with a symbol (INVALID_PERSON_NAMES), the phone without the country code (INVALID_PHONES). */
const NAME_WITH_DIGIT_AT = 3;
const NAME_WITH_SYMBOL_AT = 4;
const PHONE_WITHOUT_CODE_AT = 0;

/** A first name, a last name and a phone the formats refuse, taken from the shared tables of cases. */
export const REFUSED_FIRST_NAME = takeRowAt(INVALID_PERSON_NAMES, NAME_WITH_DIGIT_AT).build();
export const REFUSED_LAST_NAME = takeRowAt(INVALID_PERSON_NAMES, NAME_WITH_SYMBOL_AT).build();
export const REFUSED_PHONE = takeRowAt(INVALID_PHONES, PHONE_WITHOUT_CODE_AT).phone;
