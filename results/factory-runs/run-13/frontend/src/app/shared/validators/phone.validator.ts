import { required, validate, type SchemaPath } from '@angular/forms/signals';
import { ACCOUNT_RULES } from '@shared/config/account-rules.config';
import { AccountErrorKind } from './account-error-kind.enum';
import { buildAccountError } from './build-account-error.util';

/** Checks a phone (DEF-ACC-10): the product's international form; empty is fine unless the form requires it. */
export function validatePhone(path: SchemaPath<string>, isRequired: boolean): void {
  if (isRequired) required(path, { error: buildAccountError(AccountErrorKind.PhoneRequired) });
  validate(path, ({ value }) => {
    const phone = value();
    if (phone === '') return null;
    return ACCOUNT_RULES.phone.pattern.test(phone)
      ? null
      : buildAccountError(AccountErrorKind.PhoneFormat);
  });
}
