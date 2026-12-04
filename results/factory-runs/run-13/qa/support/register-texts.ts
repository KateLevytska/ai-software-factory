import { PRODUCT_CONFIG } from './product.ts';
import { SIGN_IN_TEXT } from './sign-in-texts.ts';

const NAME_LIMITS = PRODUCT_CONFIG.accounts.personName;
const STRENGTH_LIMITS = PRODUCT_CONFIG.accounts.password;
const EMAIL_EXAMPLE = 'name@domain.ua';

/** The words of the registration page `/register` and its code step in the product's language (uk-UA), as the approved design writes them. */
export const REGISTER_TEXT = {
  heading: 'Створіть обліковий запис',
  codeHeading: 'Підтвердіть пошту',
  firstNameLabel: "Ім'я",
  lastNameLabel: 'Прізвище',
  emailLabel: SIGN_IN_TEXT.emailLabel,
  maskedLabel: SIGN_IN_TEXT.maskedLabel,
  confirmationLabel: 'Повторіть пароль',
  submitLabel: 'Зареєструватися',
  emailInvalid: `Вкажіть e-mail у форматі ${EMAIL_EXAMPLE}`,
  emailTaken: 'Цей e-mail уже зареєстровано — увійдіть або відновіть пароль',
  strengthReason: `Пароль: ${STRENGTH_LIMITS.minLength}–${STRENGTH_LIMITS.maxLength} символів, велика й мала латинські літери, цифра і спецсимвол`,
  confirmationMismatch: 'Паролі не збігаються — введіть той самий пароль',
};

/** The two name fields of the registration: the label, the reason for an empty one and the reason for one that breaks the rule (DEF-ACC-06). */
export const REGISTER_NAME_FIELDS = [
  {
    label: REGISTER_TEXT.firstNameLabel,
    required: 'Вкажіть ім’я',
    rule: `${REGISTER_TEXT.firstNameLabel}: ${NAME_LIMITS.minLength}–${NAME_LIMITS.maxLength} літер, можна апостроф і дефіс`,
  },
  {
    label: REGISTER_TEXT.lastNameLabel,
    required: 'Вкажіть прізвище',
    rule: `${REGISTER_TEXT.lastNameLabel}: ${NAME_LIMITS.minLength}–${NAME_LIMITS.maxLength} літер, можна апостроф і дефіс`,
  },
] as const;

/** The words of the code step: shared by the registration and the sign-in of an unconfirmed e-mail. */
export const CODE_STEP_TEXT = {
  submitLabel: 'Підтвердити',
  resendName: 'Повторити надсилання коду',
  wrongCode: 'Код невірний або застарілий — запросіть новий',
  resentTitle: 'Новий код надіслано',
  cellName: /^Цифра \d+$/,
  signInNotice: 'Пошту ще не підтверджено',
};

/** The line under the cells: the e-mail the code went to. */
export function buildCodeSentText(email: string): string {
  return `Код з ${PRODUCT_CONFIG.accounts.confirmationCodeDigits} цифр надіслано на ${email}`;
}

/** The notice after a new code was requested: names the e-mail and says the earlier code no longer works. */
export function buildResentText(email: string): string {
  return `Лист із новим кодом надіслано на ${email}. Попередній код більше не діє.`;
}

/** The reason under an e-mail longer than the limit (DEF-ACC-01). */
export const EMAIL_TOO_LONG = `E-mail: до ${PRODUCT_CONFIG.accounts.email.maxLength} символів`;
