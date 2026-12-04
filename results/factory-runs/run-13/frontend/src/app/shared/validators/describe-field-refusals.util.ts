import type { AppError } from '@core/errors/app-error.model';
import type { AccountErrorKind } from './account-error-kind.enum';
import { findServerRefusal } from './find-server-refusal.util';
import type { ServerRefusal } from './validate-server-refusal.validator';

/**
 * The fields of a form the server refused (FE-ERR-03), each with the value that was sent and the app's
 * own words of the kind the form's table gives that field (DEF-FLD-09). Only a field the error names,
 * that the form has and that was sent is in the answer, so a failure that none of the form's fields
 * explains gives none and the page says it in an alert; `sent` is `null` while nothing was sent.
 */
export function describeFieldRefusals<Field extends string>(
  error: AppError | null,
  sent: Partial<Record<Field, string>> | null,
  kinds: Record<Field, AccountErrorKind>
): Partial<Record<Field, ServerRefusal>> {
  if (error === null || sent === null) return {};
  const refusals: Partial<Record<Field, ServerRefusal>> = {};
  for (const field of Object.keys(error.fieldErrors).filter(name => Object.hasOwn(kinds, name))) {
    const refusal = findServerRefusal(sent[field as Field], kinds[field as Field]);
    if (refusal !== null) refusals[field as Field] = refusal;
  }
  return refusals;
}
