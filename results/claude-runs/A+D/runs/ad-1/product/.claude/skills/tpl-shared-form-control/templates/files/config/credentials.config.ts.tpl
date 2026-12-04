import { PRODUCT_CONFIG } from '@core/config/product.config';
import { PasswordRequirement } from '@shared/models/password-requirement.enum';
import { escapeCharacterClass } from '@shared/utils/escape-character-class.util';

const { email, password, personName } = PRODUCT_CONFIG.accounts;
/** DEF-ACC-03: one set of special characters, the same on the server. */
const SPECIAL = `[${escapeCharacterClass(password.specialCharacters.join(''))}]`;
const LENGTH = `.{${password.minLength},${password.maxLength}}`;

/**
 * The credential rules of the Factory (DEF-ACC-01, DEF-ACC-02/03, DEF-ACC-06), built from the
 * product's variables (PRODUCT_CONFIG.accounts): the same values the server and QA read.
 */
export const CREDENTIALS_CONFIG = {
  /** DEF-ACC-01: the one accepted e-mail format of every form, sign-in included. */
  emailPattern: new RegExp(email.pattern),
  emailMaxLength: email.maxLength,
  /** DEF-ACC-02/03: the length with a lowercase and an uppercase letter, a digit and a special character. */
  passwordPattern: new RegExp(`^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*${SPECIAL})${LENGTH}$`),
  passwordMinLength: password.minLength,
  passwordMaxLength: password.maxLength,
  /** The parts of DEF-ACC-02/03, one per line of the requirements list (DEF-FLD-04). */
  passwordRequirements: {
    [PasswordRequirement.Uppercase]: /[A-Z]/,
    [PasswordRequirement.Lowercase]: /[a-z]/,
    [PasswordRequirement.Digit]: /\d/,
    [PasswordRequirement.Special]: new RegExp(SPECIAL),
    [PasswordRequirement.Length]: new RegExp(`^${LENGTH}$`),
  },
  /** DEF-FLD-05: the meter adds a point per requirement, per long length reached and for no common pattern. */
  passwordStrength: {
    maxScore: 8,
    mediumFrom: 3,
    strongFrom: 7,
    longLength: 12,
    longestLength: password.maxLength,
    commonPatterns: [/123456/, /abcdef/i, /qwerty/i, /password/i, /admin/i, /(.)\1{2,}/],
  },
  /** DEF-ACC-06: first and last name, the letters and separators of the variables. */
  namePattern: new RegExp(
    `^[${personName.letters}${escapeCharacterClass(personName.separators)}]{${personName.minLength},${personName.maxLength}}$`
  ),
} as const;
