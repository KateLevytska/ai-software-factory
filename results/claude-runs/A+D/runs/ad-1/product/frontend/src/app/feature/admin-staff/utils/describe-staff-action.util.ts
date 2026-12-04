import { StaffMember } from '@shared/api/generated/api-models';
import { ConfirmRequest } from '@shared/services/confirm-service/confirm-service';
import { STAFF_ACTION_TEXT, STAFF_CONFIRM_TEXT } from '../models/admin-staff.constants';
import { StaffAction } from '../models/staff-action.enum';

/** What an action asks first (DEF-UI-14): its own word, naming the e-mails it changes. */
export function describeStaffAction(
  action: StaffAction,
  members: readonly StaffMember[]
): ConfirmRequest {
  const words = STAFF_ACTION_TEXT[action];
  return {
    header: words.header,
    message: STAFF_CONFIRM_TEXT.message(members.map(member => member.email).join(', ')),
    accept: words.label,
    reject: STAFF_CONFIRM_TEXT.reject,
    danger: words.danger,
  };
}
