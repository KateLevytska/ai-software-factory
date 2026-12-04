import { describe, it, expect } from 'vitest';
import { StaffRole, StaffStatus, type StaffMember } from '@shared/api/generated/api-models';
import { BadgeVariant } from '@shared/models/badge-variant.enum';
import { toStaffList } from './to-staff-list.util';

const INVITED: StaffMember = {
  id: 'r-1',
  firstName: null,
  lastName: null,
  email: 'new.staff@mail.com',
  role: StaffRole.Receptionist,
  hotels: [{ id: 'h-1', name: 'Forest Lodge' }],
  createdAt: '2026-12-01T09:00:00Z',
  status: StaffStatus.Invited,
  lastSignInAt: null,
};
const ADMIN: StaffMember = {
  ...INVITED,
  id: 'a-1',
  firstName: 'Олена',
  lastName: 'Мельник',
  role: StaffRole.Admin,
  hotels: [],
  status: StaffStatus.Active,
  lastSignInAt: '2026-12-02T08:00:00Z',
};

describe('toStaffList', () => {
  it('F-36 AC-1: says each account in words: name, role, hotel, status and last sign-in @BKG-STAFF-001', () => {
    const list = toStaffList(
      { items: [ADMIN, INVITED], total: 25, page: 0, size: 10 },
      'uk-UA',
      'a-1'
    );
    expect(list.pageCount).toBe(3);
    expect(list.items[0]).toMatchObject({
      name: 'Олена Мельник',
      isSelf: true,
      roleText: 'Адміністратор',
      hotelText: '—',
      statusText: 'Активний',
      badge: BadgeVariant.Success,
      lastSignInText: '02.12.2026',
    });
    expect(list.items[1]).toMatchObject({
      name: 'Ще не вказано',
      hasName: false,
      isSelf: false,
      hotelText: 'Forest Lodge',
      statusText: 'Запрошений',
      lastSignInText: '—',
      hasSignedIn: false,
    });
  });

  it('F-36 AC-1: an empty list still has one page', () => {
    expect(toStaffList({ items: [], total: 0, page: 0, size: 10 }, 'uk-UA', null).pageCount).toBe(
      1
    );
  });
});
