import { PRODUCT_CONFIG } from '@core/config/product.config';

/** Formats of the shared fields beyond the credentials, read from the product's variables. */
export const FORM_RULES = {
  /** DEF-ACC-10: the phone of the product's locale. */
  phonePattern: new RegExp(PRODUCT_CONFIG.accounts.phonePatterns[PRODUCT_CONFIG.identity.locale]),
  /** DEF-ACC-07: a code of the product's digits. */
  codePattern: new RegExp(`^\\d{${PRODUCT_CONFIG.accounts.confirmationCodeDigits}}$`),
} as const;
