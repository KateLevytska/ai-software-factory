import type { ValidationError } from '@angular/forms/signals';
import { ACCOUNT_ERROR_TEXT } from './account-validation.constants';
import { AccountErrorKind } from './account-error-kind.enum';

/** The error of a kind with its text, as a Signal Forms validator returns it. */
export function buildAccountError(kind: AccountErrorKind): ValidationError.WithoutFieldTree {
  return { kind, message: ACCOUNT_ERROR_TEXT[kind] };
}
