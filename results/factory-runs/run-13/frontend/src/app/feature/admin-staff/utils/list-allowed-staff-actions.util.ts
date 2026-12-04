import { StaffStatus } from '@shared/api/generated/api-models';
import { StaffAction } from '../models/staff-action.enum';

/**
 * Which actions apply to every one of the chosen accounts (BKG-STAFF-001): block to those that are
 * not blocked, unblock to those that are, archive to any. With nothing chosen none applies.
 */
export function listAllowedStaffActions(
  statuses: readonly StaffStatus[]
): Record<StaffAction, boolean> {
  const chosen = statuses.length > 0;
  return {
    [StaffAction.Block]: chosen && statuses.every(status => status !== StaffStatus.Blocked),
    [StaffAction.Unblock]: chosen && statuses.every(status => status === StaffStatus.Blocked),
    [StaffAction.Archive]: chosen,
  };
}
