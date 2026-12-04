import { describe, it, expect } from 'vitest';
import { UserStatus } from '@shared/api/generated/api-models';
import { STAFF_MEMBER } from '../../../testing/staff-fixture';
import { StaffAction } from '../models/staff-action.enum';
import { listStaffActions } from './list-staff-actions.util';

describe('listStaffActions', () => {
  const blocked = { ...STAFF_MEMBER, id: 'staff-2', status: UserStatus.Blocked };

  it('F-10 AC-3: offers only the actions that apply to every selected account @BKG-STAFF-001', () => {
    expect(listStaffActions([])).toEqual([]);
    expect(listStaffActions([STAFF_MEMBER])).toEqual([StaffAction.Block, StaffAction.Archive]);
    expect(listStaffActions([blocked])).toEqual([StaffAction.Unblock, StaffAction.Archive]);
    expect(listStaffActions([STAFF_MEMBER, blocked])).toEqual([StaffAction.Archive]);
  });
});
