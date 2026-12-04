import { PasswordStrengthLevel } from '@shared/models/password-strength-level.enum';

/** The words of the meter (FE-TEXT-01), in the language of `identity.locale`. */
export const PASSWORD_STRENGTH_TEXT = {
  meterName: 'Надійність пароля',
  caption: 'Надійність:',
} as const;

/** The word for each strength: a meter is never colour alone. */
export const PASSWORD_STRENGTH_WORDS: Record<PasswordStrengthLevel, string> = {
  [PasswordStrengthLevel.Weak]: 'Слабкий',
  [PasswordStrengthLevel.Medium]: 'Середній',
  [PasswordStrengthLevel.Strong]: 'Сильний',
};

/** The classes of the parts of `ht-password-strength`, as its template draws them (FE-UI-05). */
export const PASSWORD_STRENGTH_PARTS = {
  root: 'flex flex-col gap-1',
  meter: 'flex gap-1',
  cellOn: 'h-1.5 flex-1 bg-text',
  cellOff: 'h-1.5 flex-1 bg-border',
  caption: 'text-body-sm text-text-secondary',
  word: 'font-semibold text-text',
} as const;
