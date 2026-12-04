import { describe, it, expect } from 'vitest';
import { STAFF_MEMBER } from '../../../testing/staff-fixture';
import { STAFF_ACTION_TEXT } from '../models/admin-staff.constants';
import { StaffAction } from '../models/staff-action.enum';
import { describeStaffAction } from './describe-staff-action.util';

describe('describeStaffAction', () => {
  it('F-10 AC-3: asks with the action’s own word, naming the e-mails @DEF-UI-14', () => {
    const request = describeStaffAction(StaffAction.Archive, [
      STAFF_MEMBER,
      { ...STAFF_MEMBER, email: 'ivan@mail.com' },
    ]);
    expect(request).toMatchObject({
      accept: STAFF_ACTION_TEXT[StaffAction.Archive].label,
      danger: true,
    });
    expect(request.message).toContain('olena@mail.com, ivan@mail.com');
  });
});
