import { describe, it, expect } from 'vitest';
import { STAFF_REFUSAL_TEXT } from '../models/admin-staff.constants';
import { StaffAction } from '../models/staff-action.enum';
import { describeStaffRefusal } from './describe-staff-refusal.util';

const CONFLICT = 409;

describe('describeStaffRefusal', () => {
  it('F-36 AC-4: a refused block with oneself among the accounts says it is about oneself @BKG-STAFF-001', () => {
    const refusal = describeStaffRefusal(StaffAction.Block, CONFLICT, {
      selfChosen: true,
      self: 'Олена Мельник',
      lastAdmin: '',
    });
    expect(refusal.title).toBe(STAFF_REFUSAL_TEXT.selfTitle);
    expect(refusal.detail).toContain('Олена Мельник');
  });

  it('F-36 AC-4: a refused archive of others says it is the last active admin @BKG-STAFF-001', () => {
    expect(
      describeStaffRefusal(StaffAction.Archive, CONFLICT, {
        selfChosen: false,
        self: '',
        lastAdmin: 'Марія Коваль',
      }).title
    ).toBe(STAFF_REFUSAL_TEXT.lastAdminTitle);
    expect(
      describeStaffRefusal(StaffAction.Block, CONFLICT, {
        selfChosen: false,
        self: '',
        lastAdmin: 'Марія Коваль',
      }).detail
    ).toBe('Марія Коваль — єдиний активний адміністратор. Спершу додайте іншого адміністратора.');
  });

  it('F-36 AC-4: a refused unblock is an archived account @BKG-STAFF-001', () => {
    expect(
      describeStaffRefusal(StaffAction.Unblock, CONFLICT, {
        selfChosen: true,
        self: '',
        lastAdmin: '',
      }).title
    ).toBe(STAFF_REFUSAL_TEXT.archivedTitle);
  });

  it('F-36 AC-4: any other failure gets the general text', () => {
    expect(
      describeStaffRefusal(StaffAction.Block, 500, { selfChosen: true, self: '', lastAdmin: '' })
        .title
    ).toBe(STAFF_REFUSAL_TEXT.failedTitle);
  });
});
