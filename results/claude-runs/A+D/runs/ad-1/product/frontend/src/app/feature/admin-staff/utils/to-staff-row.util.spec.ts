import { describe, it, expect } from 'vitest';
import { Role, UserStatus } from '@shared/api/generated/api-models';
import { STAFF_MEMBER } from '../../../testing/staff-fixture';
import { ADMIN_STAFF_TEXT, STAFF_STATUS_LABELS } from '../models/admin-staff.constants';
import { toStaffRow } from './to-staff-row.util';

describe('toStaffRow', () => {
  it('F-10 AC-1: says each column in words, a missing value as a dash @BKG-STAFF-001', () => {
    expect(toStaffRow(STAFF_MEMBER)).toMatchObject({
      id: 'staff-1',
      name: 'Олена Коваль',
      hotel: 'Опера',
      status: STAFF_STATUS_LABELS[UserStatus.Active],
      addedAt: '02.01.2026',
      lastSignIn: '05.03.2026',
    });
    const invited = toStaffRow({
      ...STAFF_MEMBER,
      firstName: null,
      lastName: null,
      role: Role.Admin,
      hotelName: null,
      lastSignInAt: null,
    });
    expect(invited).toMatchObject({
      name: ADMIN_STAFF_TEXT.never,
      lastSignIn: ADMIN_STAFF_TEXT.never,
    });
  });
});
