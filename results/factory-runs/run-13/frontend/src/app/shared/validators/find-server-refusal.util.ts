import { AccountErrorKind } from './account-error-kind.enum';
import { buildAccountError } from './build-account-error.util';
import type { ServerRefusal } from './validate-server-refusal.validator';

/**
 * What the server refused at a field: the value that was sent and the app's own error of the kind the
 * refusal has (DEF-FLD-09), or none while no request was sent or nothing was refused.
 */
export function findServerRefusal(
  sentValue: string | undefined,
  kind: AccountErrorKind | undefined
): ServerRefusal | null {
  return sentValue !== undefined && kind !== undefined
    ? { sentValue, error: buildAccountError(kind) }
    : null;
}
