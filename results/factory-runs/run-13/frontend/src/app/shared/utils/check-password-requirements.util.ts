import { ACCOUNT_RULES } from '@shared/config/account-rules.config';
import { PasswordRequirement } from '@shared/models/password-requirement.enum';

/** A line break: the server's expression is on one line (its `.` matches none), so a password has none. */
const LINE_BREAK = /[\n\r\u{2028}\u{2029}]/u;

/**
 * Which requirements of a password are met (BKG-AUTH-003): the password is valid when all are. Its
 * length counts characters (code points), as the server counts them.
 */
export function checkPasswordRequirements(password: string): Record<PasswordRequirement, boolean> {
  const { minLength, maxLength, specialCharacters } = ACCOUNT_RULES.password;
  const characters = [...password];
  return {
    [PasswordRequirement.Length]:
      characters.length >= minLength &&
      characters.length <= maxLength &&
      !LINE_BREAK.test(password),
    [PasswordRequirement.Lowercase]: /[a-z]/.test(password),
    [PasswordRequirement.Uppercase]: /[A-Z]/.test(password),
    [PasswordRequirement.Digit]: /\d/.test(password),
    [PasswordRequirement.SpecialCharacter]: characters.some(character =>
      specialCharacters.has(character)
    ),
  };
}
