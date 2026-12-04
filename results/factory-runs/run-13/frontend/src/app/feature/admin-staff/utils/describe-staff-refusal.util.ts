import { HttpStatusCode } from '@angular/common/http';
import { STAFF_REFUSAL_TEXT } from '../models/admin-staff.constants';
import { StaffAction } from '../models/staff-action.enum';

/** A refused action in words: a title and what it means for the admin. */
export interface StaffRefusal {
  readonly title: string;
  readonly detail: string;
}

/**
 * Says why the server refused an action in the app's own words (AC-4, FE-TEXT-01): the server checks
 * oneself first, then the last active admin, so a refused block or archive that had the signed-in
 * admin among its accounts is about them; an unblock is refused only for an archived account.
 * Any other failure gets the general text.
 */
export function describeStaffRefusal(
  action: StaffAction,
  status: number | null,
  names: {
    readonly selfChosen: boolean;
    readonly self: string;
    readonly lastAdmin: string;
  }
): StaffRefusal {
  if (status !== HttpStatusCode.Conflict)
    return { title: STAFF_REFUSAL_TEXT.failedTitle, detail: STAFF_REFUSAL_TEXT.failed };
  if (action === StaffAction.Unblock)
    return { title: STAFF_REFUSAL_TEXT.archivedTitle, detail: STAFF_REFUSAL_TEXT.archived };
  return names.selfChosen
    ? { title: STAFF_REFUSAL_TEXT.selfTitle, detail: STAFF_REFUSAL_TEXT.self(names.self) }
    : {
        title: STAFF_REFUSAL_TEXT.lastAdminTitle,
        detail: STAFF_REFUSAL_TEXT.lastAdmin(names.lastAdmin),
      };
}
