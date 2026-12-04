import { HttpStatusCode } from '@angular/common/http';
import type { AppError } from '@core/errors/app-error.model';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { findServerRefusal } from '@shared/validators/find-server-refusal.util';
import type { ServerRefusal } from '@shared/validators/validate-server-refusal.validator';

const EMAIL_FIELD = 'email';

/**
 * What the server refused at the new e-mail (AC-2, FE-ERR-03, DEF-FLD-09): an e-mail that has an
 * account (409) says so, any other refusal of the field (422) says the format is wrong; the value
 * sent goes with it, so the error goes once the person changes the e-mail. None while nothing was
 * sent or the failure names no e-mail, which the page then says in a toast.
 */
export function describeEmailRefusal(
  error: AppError | null,
  sent: string | null
): ServerRefusal | null {
  if (error === null || sent === null || !Object.hasOwn(error.fieldErrors, EMAIL_FIELD))
    return null;
  const kind =
    error.status === HttpStatusCode.Conflict
      ? AccountErrorKind.EmailChangeTaken
      : AccountErrorKind.EmailFormat;
  return findServerRefusal(sent, kind);
}
