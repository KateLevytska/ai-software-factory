import { describe, it, expect } from 'vitest';
import { Role, StaffMember, UserStatus } from '@shared/api/generated/api-models';
import { toReceptionistChoices } from './to-receptionist-choices.util';

const MEMBER: StaffMember = {
  id: 'staff-1',
  firstName: 'Олена',
  lastName: 'Коваль',
  email: 'olena@mail.com',
  role: Role.Receptionist,
  hotelId: 'hotel-1',
  hotelName: 'Опера',
  addedAt: '2026-01-01T00:00:00Z',
  status: UserStatus.Active,
  lastSignInAt: null,
};

describe('toReceptionistChoices', () => {
  it('F-09 AC-5: offers only active receptionists, with the hotel each serves @BKG-STAFF-001', () => {
    const choices = toReceptionistChoices([
      MEMBER,
      { ...MEMBER, id: 'staff-2', status: UserStatus.Blocked },
      { ...MEMBER, id: 'staff-3', role: Role.Admin },
      {
        ...MEMBER,
        id: 'staff-4',
        firstName: null,
        lastName: null,
        email: 'new@mail.com',
        hotelName: null,
      },
    ]);
    expect(choices).toEqual([
      { label: 'Олена Коваль · olena@mail.com · Опера', value: 'staff-1' },
      { label: 'new@mail.com', value: 'staff-4' },
    ]);
  });
});
