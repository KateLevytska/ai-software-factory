import { required, validate, type SchemaPath } from '@angular/forms/signals';
import { checkPasswordRequirements } from '@shared/utils/check-password-requirements.util';
import { AccountErrorKind } from './account-error-kind.enum';
import { buildAccountError } from './build-account-error.util';

/**
 * Checks a password field before anything is sent (BKG-AUTH-003, DEF-ACC-02): required and every
 * requirement met. Every password field uses it, sign-in included.
 */
export function validatePassword(path: SchemaPath<string>): void {
  required(path, { error: buildAccountError(AccountErrorKind.PasswordRequired) });
  validate(path, ({ value }) => {
    const password = value();
    if (password === '') return null;
    const met = Object.values(checkPasswordRequirements(password)).every(Boolean);
    return met ? null : buildAccountError(AccountErrorKind.PasswordRequirements);
  });
}
