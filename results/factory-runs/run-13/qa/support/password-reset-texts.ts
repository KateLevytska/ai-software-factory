import { PRODUCT_CONFIG } from './product.ts';

/** The words of the password reset page `/password-reset` in the product's language (uk-UA), as the approved design writes them. */
export const RESET_TEXT = {
  forgotLink: 'Забули пароль?',
  emailHeading: 'Забули пароль?',
  codeHeading: 'Введіть код і пароль',
  doneHeading: 'Пароль змінено',
  requestLabel: 'Надіслати',
  newFieldLabel: 'Новий пароль',
  saveLabel: 'Зберегти',
  doneNotice: 'Пароль оновлено. Усі попередні сеанси завершено.',
  doneLink: 'Увійти',
  backLink: 'Назад до входу',
};

/** The line under the code's cells: names the e-mail without saying whether an account has it. */
export function buildResetHint(email: string): string {
  return `Якщо для ${email} є обліковий запис, ми надіслали код із ${PRODUCT_CONFIG.accounts.confirmationCodeDigits} цифр`;
}
