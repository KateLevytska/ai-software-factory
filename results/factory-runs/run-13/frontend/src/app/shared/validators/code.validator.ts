import { validate, type SchemaPath } from '@angular/forms/signals';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { AccountErrorKind } from './account-error-kind.enum';
import { buildAccountError } from './build-account-error.util';

const CODE_PATTERN = new RegExp(`^\\d{${PRODUCT_CONFIG.accounts.confirmationCodeDigits}}$`);

/** Checks the code of an e-mail before it is sent (DEF-ACC-07): exactly the product's number of digits. */
export function validateCode(path: SchemaPath<string>): void {
  validate(path, ({ value }) =>
    CODE_PATTERN.test(value()) ? null : buildAccountError(AccountErrorKind.CodeFormat)
  );
}
