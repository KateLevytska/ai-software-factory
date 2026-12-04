import { required, validate, type SchemaPath } from '@angular/forms/signals';
import { AccountErrorKind } from './account-error-kind.enum';
import { buildAccountError } from './build-account-error.util';

/**
 * Checks the confirmation of a password being set (DEF-ACC-04): required, and the same as the
 * password. A password changed after the confirmation was typed makes it differ again.
 */
export function validatePasswordConfirmation(
  confirmation: SchemaPath<string>,
  password: SchemaPath<string>
): void {
  required(confirmation, {
    error: buildAccountError(AccountErrorKind.PasswordConfirmationRequired),
  });
  validate(confirmation, ({ value, valueOf }) => {
    if (value() === '') return null;
    return value() === valueOf(password)
      ? null
      : buildAccountError(AccountErrorKind.PasswordMismatch);
  });
}
