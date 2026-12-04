import { HttpStatusCode } from '@angular/common/http';
import type { AppError } from '@core/errors/app-error.model';
import type { StaffInvite } from '@shared/api/generated/api-models';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { describeFieldRefusals } from '@shared/validators/describe-field-refusals.util';
import { findServerRefusal } from '@shared/validators/find-server-refusal.util';
import type { ServerRefusal } from '@shared/validators/validate-server-refusal.validator';

/** The fields of the add dialog the server refused, named as the API names them (`hotelIds` is the hotel field). */
export interface StaffInviteRefusals {
  readonly email?: ServerRefusal;
  readonly hotelIds?: ServerRefusal;
}

const REFUSAL_KIND: Record<keyof StaffInviteRefusals, AccountErrorKind> = {
  email: AccountErrorKind.EmailFormat,
  hotelIds: AccountErrorKind.StaffHotelRequired,
};

/**
 * What the server refused in an invitation, at the field, in the app's own words (AC-2, FE-ERR-03): an
 * e-mail that has an account (409) at the e-mail, each field a 422 names at its field. A failure that
 * names no field of the form gives none, so the page says it in a toast.
 */
export function describeStaffInviteRefusals(
  error: AppError | null,
  sent: StaffInvite | null
): StaffInviteRefusals {
  if (error === null || sent === null) return {};
  if (error.status === HttpStatusCode.Conflict)
    return { email: findServerRefusal(sent.email, AccountErrorKind.StaffEmailTaken) ?? undefined };
  return describeFieldRefusals(
    error,
    { email: sent.email, hotelIds: sent.hotelIds?.[0] ?? '' },
    REFUSAL_KIND
  );
}
