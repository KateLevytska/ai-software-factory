// The formats of an account's fields, each written once (BKG-AUTH-002, BKG-AUTH-003, DEF-ACC-06,
// DEF-ACC-10): request schemas spread these fields, the setup and the tests use the same checks.
import { Type } from '@sinclair/typebox';
import { PRODUCT_CONFIG } from './product.config.ts';

const { email, password, personName, phonePatterns } = PRODUCT_CONFIG.accounts;

/** BKG-AUTH-002: one pattern, at most `accounts.email.maxLength` characters; 422 at the field `email`. */
export const EmailField = Type.String({
  pattern: email.pattern,
  maxLength: email.maxLength,
  description: 'An address like name@domain.ua.',
});

/** A character set of a pattern: the characters that have a meaning inside `[...]` are escaped. */
const escapeForClass = (characters: string): string => characters.replace(/[\\\]^-]/g, '\\$&');

/** What a password needs besides its length: its message and the pattern that finds it (BKG-AUTH-003). */
const PASSWORD_REQUIREMENTS: readonly { readonly message: string; readonly source: string }[] = [
  { message: 'at least one lowercase Latin letter', source: '[a-z]' },
  { message: 'at least one uppercase Latin letter', source: '[A-Z]' },
  { message: 'at least one digit', source: '\\d' },
  {
    message: `at least one special character of ${password.specialCharacters.join('')}`,
    source: `[${escapeForClass(password.specialCharacters.join(''))}]`,
  },
];

const LENGTH_REQUIREMENT = `${password.minLength}–${password.maxLength} characters`;

/** BKG-AUTH-003 as one expression built from the product's variables. */
const PASSWORD_PATTERN = `^${PASSWORD_REQUIREMENTS.map(({ source }) => `(?=.*${source})`).join('')}.{${password.minLength},${password.maxLength}}$`;

/** A password that is set (registration, a change, an initial one): 422 at the field `password`. */
export const PasswordField = Type.String({
  pattern: PASSWORD_PATTERN,
  description: `${LENGTH_REQUIREMENT}, with ${PASSWORD_REQUIREMENTS.map(({ message }) => message).join(', ')}.`,
});

/** The expression as the request validator reads it: code points, one flag; setup and tests use it too. */
const PASSWORD_EXPRESSION = new RegExp(PASSWORD_PATTERN, 'u');

/** What is said when only the expression refuses a password: it is on one line (the dot matches no line break). */
const ONE_LINE_REQUIREMENT = 'a single line, without line breaks';

/**
 * What a password lacks, in words; empty when it is acceptable (BKG-AUTH-003). The one expression
 * decides; the requirements only give the words.
 */
export function findPasswordProblems(value: string): string[] {
  if (PASSWORD_EXPRESSION.test(value)) return [];
  const length = [...value].length;
  const lengthProblem =
    length < password.minLength || length > password.maxLength ? [LENGTH_REQUIREMENT] : [];
  const missing = PASSWORD_REQUIREMENTS.filter(
    ({ source }) => !new RegExp(source, 'u').test(value)
  ).map(({ message }) => message);
  const problems = [...lengthProblem, ...missing];
  return problems.length ? problems : [ONE_LINE_REQUIREMENT];
}

/** DEF-ACC-06: letters and separators, a letter at both ends (a text is trimmed), `accounts.personName` long. */
export const PersonNameField = Type.String({
  pattern: `^[${personName.letters}]([${personName.letters}${personName.separators}]*[${personName.letters}])?$`,
  minLength: personName.minLength,
  maxLength: personName.maxLength,
});

/** DEF-ACC-10: the international form of the product's country. */
export const PhoneField = Type.String({
  pattern: phonePatterns[PRODUCT_CONFIG.identity.locale],
});

/** DEF-FLD-07: a short required text (a name, a city): not blank, at most `fields.shortTextMaxLength` characters. */
export const ShortTextField = Type.String({
  minLength: 1,
  pattern: '\\S',
  maxLength: PRODUCT_CONFIG.fields.shortTextMaxLength,
});

/** DEF-FLD-07: a long text (a description), possibly empty, at most `fields.longTextMaxLength` characters. */
export const LongTextField = Type.String({ maxLength: PRODUCT_CONFIG.fields.longTextMaxLength });

/** DEF-ACC-07: exactly `accounts.confirmationCodeDigits` digits; 422 at the field `code`. */
export const CodeField = Type.String({
  pattern: `^\\d{${PRODUCT_CONFIG.accounts.confirmationCodeDigits}}$`,
  description: `${PRODUCT_CONFIG.accounts.confirmationCodeDigits} digits.`,
});
