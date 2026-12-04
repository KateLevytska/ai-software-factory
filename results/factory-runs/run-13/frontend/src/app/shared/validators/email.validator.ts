import { required, validate, type SchemaPath } from '@angular/forms/signals';
import { ACCOUNT_RULES } from '@shared/config/account-rules.config';
import { AccountErrorKind } from './account-error-kind.enum';
import { buildAccountError } from './build-account-error.util';

/**
 * Checks an e-mail field before anything is sent (BKG-AUTH-002, DEF-ACC-01): required, the product's
 * format and length. Every form with an e-mail uses it, sign-in included.
 */
export function validateEmail(path: SchemaPath<string>): void {
  required(path, { error: buildAccountError(AccountErrorKind.EmailRequired) });
  validate(path, ({ value }) => {
    const email = value();
    if (email === '') return null;
    if (email.length > ACCOUNT_RULES.email.maxLength)
      return buildAccountError(AccountErrorKind.EmailLength);
    return ACCOUNT_RULES.email.pattern.test(email)
      ? null
      : buildAccountError(AccountErrorKind.EmailFormat);
  });
}
