import { StaffMember, UserStatus } from '@shared/api/generated/api-models';
import { StaffAction } from '../models/staff-action.enum';

/** The states each action starts from (BKG-STAFF-001). */
const ALLOWED_FROM: Readonly<Record<StaffAction, readonly UserStatus[]>> = {
  [StaffAction.Block]: [UserStatus.Active, UserStatus.Invited],
  [StaffAction.Unblock]: [UserStatus.Blocked],
  [StaffAction.Archive]: [UserStatus.Active, UserStatus.Invited, UserStatus.Blocked],
};

/** The actions that apply to every selected account; none without a selection. */
export function listStaffActions(selected: readonly StaffMember[]): StaffAction[] {
  if (!selected.length) return [];
  return Object.values(StaffAction).filter(action =>
    selected.every(member => ALLOWED_FROM[action].includes(member.status))
  );
}
