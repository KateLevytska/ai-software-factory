import { PRODUCT_CONFIG } from '@core/config/product.config';
import { ACCOUNT_RULES } from '@shared/config/account-rules.config';
import { ACCOUNT_FIELD_TEXT } from '@shared/models/account-field.constants';
import { AccountErrorKind } from './account-error-kind.enum';

const { email, password, personName } = ACCOUNT_RULES;
const nameLimits = `${personName.minLength}–${personName.maxLength} літер, можна апостроф і дефіс`;

/**
 * The text of each error (DEF-FLD-09, FE-TEXT-01), in the language of `identity.locale`: what is wrong
 * and what to do, with the real limits, never a pattern or the server's words.
 */
export const ACCOUNT_ERROR_TEXT: Record<AccountErrorKind, string> = {
  [AccountErrorKind.EmailRequired]: 'Вкажіть e-mail',
  [AccountErrorKind.EmailFormat]: 'Вкажіть e-mail у форматі name@domain.ua',
  [AccountErrorKind.EmailLength]: `E-mail: до ${email.maxLength} символів`,
  [AccountErrorKind.EmailTaken]: 'Цей e-mail уже зареєстровано — увійдіть або відновіть пароль',
  [AccountErrorKind.EmailChangeTaken]: 'На цю пошту вже є обліковий запис — вкажіть іншу',
  [AccountErrorKind.StaffEmailTaken]: 'Для цієї адреси вже є акаунт',
  [AccountErrorKind.StaffHotelRequired]: 'Оберіть готель для рецепціоніста',
  [AccountErrorKind.StaffRoleRequired]: 'Оберіть роль співробітника',
  [AccountErrorKind.PasswordRequired]: 'Вкажіть пароль',
  [AccountErrorKind.CurrentPasswordWrong]:
    'Поточний пароль невірний — перевірте його й спробуйте ще раз',
  [AccountErrorKind.PasswordRequirements]: `Пароль: ${password.minLength}–${password.maxLength} символів, велика й мала латинські літери, цифра і спецсимвол`,
  [AccountErrorKind.PasswordConfirmationRequired]: ACCOUNT_FIELD_TEXT.confirmPassword,
  [AccountErrorKind.PasswordMismatch]: 'Паролі не збігаються — введіть той самий пароль',
  [AccountErrorKind.FirstNameRequired]: 'Вкажіть ім’я',
  [AccountErrorKind.FirstNameFormat]: `Ім'я: ${nameLimits}`,
  [AccountErrorKind.LastNameRequired]: 'Вкажіть прізвище',
  [AccountErrorKind.LastNameFormat]: `Прізвище: ${nameLimits}`,
  [AccountErrorKind.PhoneRequired]: 'Вкажіть телефон',
  [AccountErrorKind.PhoneFormat]: 'Телефон у форматі +380XXXXXXXXX',
  [AccountErrorKind.CodeFormat]: `Невірний код — введіть ${PRODUCT_CONFIG.accounts.confirmationCodeDigits} цифр з листа`,
  [AccountErrorKind.CodeRefused]: 'Код невірний або застарілий — запросіть новий',
  [AccountErrorKind.ReviewRatingRefused]: `Оцінка: від ${PRODUCT_CONFIG.fields.ratingMin} до ${PRODUCT_CONFIG.fields.ratingMax} зірок — оберіть її знову`,
  [AccountErrorKind.ReviewCommentRefused]: `Коментар: до ${PRODUCT_CONFIG.domain.reviews.commentMaxLength} символів — скоротіть його`,
};
