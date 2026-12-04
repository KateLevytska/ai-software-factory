import { describe, it, expect } from 'vitest';
import { StaffStatus } from '@shared/api/generated/api-models';
import { StaffAction } from '../models/staff-action.enum';
import { listAllowedStaffActions } from './list-allowed-staff-actions.util';

describe('listAllowedStaffActions', () => {
  it('F-36 AC-3: with nothing chosen no action applies @BKG-STAFF-001', () => {
    expect(Object.values(listAllowedStaffActions([]))).toEqual([false, false, false]);
  });

  it('F-36 AC-3: block and archive apply to accounts that are not blocked, unblock does not @BKG-STAFF-001', () => {
    expect(listAllowedStaffActions([StaffStatus.Active, StaffStatus.Invited])).toEqual({
      [StaffAction.Block]: true,
      [StaffAction.Unblock]: false,
      [StaffAction.Archive]: true,
    });
  });

  it('F-36 AC-3: unblock applies only when every chosen account is blocked @BKG-STAFF-001', () => {
    expect(listAllowedStaffActions([StaffStatus.Blocked]).unblock).toBe(true);
    expect(listAllowedStaffActions([StaffStatus.Blocked, StaffStatus.Active]).unblock).toBe(false);
    expect(listAllowedStaffActions([StaffStatus.Blocked]).block).toBe(false);
  });
});
