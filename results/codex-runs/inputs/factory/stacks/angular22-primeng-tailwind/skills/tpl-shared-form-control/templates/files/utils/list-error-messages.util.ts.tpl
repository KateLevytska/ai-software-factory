import { ValidationError } from '@angular/forms/signals';

/** The messages of a field's errors once the user has left it; an error without a message gets the fallback. */
export function listErrorMessages(
  touched: boolean,
  errors: readonly ValidationError.WithOptionalFieldTree[],
  fallback: string
): string[] {
  if (!touched) return [];
  return errors.map(error => error.message ?? fallback);
}
