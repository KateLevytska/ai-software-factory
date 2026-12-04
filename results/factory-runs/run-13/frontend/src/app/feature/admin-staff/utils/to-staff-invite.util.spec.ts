import { describe, it, expect } from 'vitest';
import { StaffRole } from '@shared/api/generated/api-models';
import { toStaffInvite } from './to-staff-invite.util';

describe('toStaffInvite', () => {
  it('F-36 AC-2: a receptionist is sent with the hotel, the e-mail trimmed @BKG-STAFF-001', () => {
    expect(
      toStaffInvite({
        email: ' new@mail.com ',
        role: StaffRole.Receptionist,
        hotelId: 'h-1',
        hotelIds: [],
      })
    ).toEqual({ email: 'new@mail.com', role: StaffRole.Receptionist, hotelIds: ['h-1'] });
  });

  it('F-36 AC-2: an admin is sent without a hotel even when one was chosen before the role changed @BKG-STAFF-001', () => {
    expect(
      toStaffInvite({ email: 'a@mail.com', role: StaffRole.Admin, hotelId: 'h-1', hotelIds: [] })
    ).toEqual({
      email: 'a@mail.com',
      role: StaffRole.Admin,
    });
  });

  it('F-36 AC-2: nothing is made while the role is not chosen', () => {
    expect(toStaffInvite({ email: 'a@mail.com', role: '', hotelId: '', hotelIds: [] })).toBeNull();
  });

  it('F-36 AC-2: where the product allows several hotels every chosen one is sent @BKG-STAFF-001', () => {
    expect(
      toStaffInvite(
        {
          email: 'a@mail.com',
          role: StaffRole.Receptionist,
          hotelId: '',
          hotelIds: ['h-1', 'h-2'],
        },
        true
      )
    ).toEqual({ email: 'a@mail.com', role: StaffRole.Receptionist, hotelIds: ['h-1', 'h-2'] });
  });
});
