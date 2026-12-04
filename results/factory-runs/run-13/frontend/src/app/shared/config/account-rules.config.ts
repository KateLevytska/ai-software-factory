import { PRODUCT_CONFIG } from '@core/config/product.config';

const { email, password, personName, phonePatterns } = PRODUCT_CONFIG.accounts;

/**
 * What an e-mail, a password, a person's name and a phone must look like (BKG-AUTH-002, BKG-AUTH-003,
 * DEF-ACC-06, DEF-ACC-10): built once from the product's variables, the same limits and patterns
 * the server checks (FE-FORM-05).
 */
export const ACCOUNT_RULES = {
  email: { pattern: new RegExp(email.pattern), maxLength: email.maxLength },
  password: {
    minLength: password.minLength,
    maxLength: password.maxLength,
    specialCharacters: new Set<string>(password.specialCharacters),
  },
  personName: {
    minLength: personName.minLength,
    maxLength: personName.maxLength,
    // A letter at both ends, like the server's PersonNameField: `-Анна`, `Анна'` and `--` are refused.
    pattern: new RegExp(
      `^[${personName.letters}]([${personName.letters}${personName.separators}]*[${personName.letters}])?$`
    ),
  },
  phone: { pattern: new RegExp(phonePatterns[PRODUCT_CONFIG.identity.locale]) },
} as const;
