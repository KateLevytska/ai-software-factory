import { HttpStatusCode } from '@angular/common/http';
import type { AppError } from '@core/errors/app-error.model';
import type { Registration } from '@shared/api/generated/api-models';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { describeFieldRefusals } from '@shared/validators/describe-field-refusals.util';
import { findServerRefusal } from '@shared/validators/find-server-refusal.util';
import { REGISTER_REFUSAL_KIND, type RegisterRefusals } from '../models/register-form.model';

/**
 * The fields of the registration the server refused (AC-2, AC-3, FE-ERR-03), each with the value that was
 * sent and the app's own words: an e-mail that has an account (409) at the e-mail, and each field a 422
 * names at that field. A failure that names no field of the form gives none, so the page says it in an
 * alert instead.
 */
export function describeRegisterRefusals(
  error: AppError | null,
  sent: Registration | null
): RegisterRefusals {
  if (error?.status === HttpStatusCode.Conflict && sent !== null)
    return { email: findServerRefusal(sent.email, AccountErrorKind.EmailTaken) ?? undefined };
  return describeFieldRefusals(error, sent, REGISTER_REFUSAL_KIND);
}
