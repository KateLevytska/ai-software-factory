import { PRODUCT_CONFIG } from '@core/config/product.config';
import { PasswordRequirement } from '@shared/models/password-requirement.enum';
import { PasswordStrength } from '@shared/models/password-strength.enum';

/** Texts of the password field (FE-TEXT-01). */
export const PASSWORD_FIELD_TEXT = {
  showPassword: 'Показати пароль',
  hidePassword: 'Сховати пароль',
  requirementsLabel: 'Пароль має містити',
  met: 'виконано',
  unmet: 'не виконано',
  strengthLabel: 'Надійність пароля',
  requirements: {
    [PasswordRequirement.Uppercase]: 'Щонайменше одну велику латинську літеру',
    [PasswordRequirement.Lowercase]: 'Щонайменше одну малу латинську літеру',
    [PasswordRequirement.Digit]: 'Щонайменше одну цифру',
    [PasswordRequirement.Special]: 'Щонайменше один спецсимвол (!@#$% тощо)',
    [PasswordRequirement.Length]: `Від ${PRODUCT_CONFIG.accounts.password.minLength} до ${PRODUCT_CONFIG.accounts.password.maxLength} символів`,
  },
  match: 'Паролі збігаються',
  strength: {
    [PasswordStrength.Weak]: 'Слабкий',
    [PasswordStrength.Medium]: 'Середній',
    [PasswordStrength.Strong]: 'Надійний',
  },
} as const;
