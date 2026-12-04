import { PRODUCT_CONFIG } from '@core/config/product.config';
import { CredentialMessages } from '@shared/validators/credentials.validator';

const { password, personName } = PRODUCT_CONFIG.accounts;

/** What every form says about an e-mail (BKG-AUTH-002, DEF-FLD-02, DEF-FLD-09). */
export const EMAIL_MESSAGES: CredentialMessages = {
  required: 'Введіть e-mail.',
  invalid: 'E-mail у форматі name@domain.ua — перевірте адресу.',
};

/** The hint under every e-mail field (DEF-FLD-02). */
export const EMAIL_HINT = 'напр. olena@mail.com';

/** What every form says about a password it sets or checks (BKG-AUTH-003, DEF-FLD-09). */
export const PASSWORD_MESSAGES: CredentialMessages = {
  required: 'Введіть пароль.',
  invalid: `Пароль: ${password.minLength}–${password.maxLength} символів, велика й мала латинські літери, цифра і спецсимвол.`,
};

export const CONFIRM_MESSAGES: CredentialMessages = {
  required: 'Повторіть пароль.',
  invalid: 'Паролі не збігаються — введіть той самий пароль.',
};

/** DEF-ACC-06: a first or last name. */
export const NAME_MESSAGES: CredentialMessages = {
  required: 'Введіть ім’я.',
  invalid: `Від ${personName.minLength} до ${personName.maxLength} літер; можна апостроф, дефіс і пробіл.`,
};

export const LAST_NAME_MESSAGES: CredentialMessages = {
  required: 'Введіть прізвище.',
  invalid: NAME_MESSAGES.invalid,
};

/** DEF-ACC-10: a phone of the product's country. */
export const PHONE_MESSAGES: CredentialMessages = {
  required: 'Введіть телефон.',
  invalid: 'Телефон у форматі +380XXXXXXXXX.',
};

/** DEF-ACC-07: a one-time code. */
export const CODE_MESSAGES: CredentialMessages = {
  required: 'Введіть код із листа.',
  invalid: `Код — ${PRODUCT_CONFIG.accounts.confirmationCodeDigits} цифр із листа.`,
};
