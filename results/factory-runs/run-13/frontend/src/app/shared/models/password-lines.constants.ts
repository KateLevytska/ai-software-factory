import { ACCOUNT_RULES } from '@shared/config/account-rules.config';
import { PasswordRequirement } from './password-requirement.enum';

const { minLength, maxLength } = ACCOUNT_RULES.password;

/** The lines under a password (DEF-FLD-04), in the order the design draws them (FE-TEXT-01). */
export const PASSWORD_LINE_TEXT: Record<PasswordRequirement, string> = {
  [PasswordRequirement.Uppercase]: 'Велика латинська літера',
  [PasswordRequirement.Lowercase]: 'Мала латинська літера',
  [PasswordRequirement.Digit]: 'Цифра',
  [PasswordRequirement.SpecialCharacter]: 'Спецсимвол',
  [PasswordRequirement.Length]: `${minLength}–${maxLength} символів`,
};

/** The order of the lines: what the design lists first is shown first. */
export const PASSWORD_LINE_ORDER = [
  PasswordRequirement.Uppercase,
  PasswordRequirement.Lowercase,
  PasswordRequirement.Digit,
  PasswordRequirement.SpecialCharacter,
  PasswordRequirement.Length,
] as const;
