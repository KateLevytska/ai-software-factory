import { describe, it, expect } from 'vitest';
import { UserRole } from '@core/auth/user-role.enum';
import { listVisibleNavItems } from './list-visible-nav-items.util';
import { NavItem } from './models/nav-item.model';

const ITEMS: NavItem[] = [
  { label: 'Головна', link: ['/'] },
  { label: 'Бронювання', link: ['/reception'], roles: [UserRole.Receptionist] },
  { label: 'Персонал', link: ['/admin', 'staff'], roles: [UserRole.Admin] },
];

describe('listVisibleNavItems', () => {
  it('shows a guest only the items of everyone', () => {
    expect(listVisibleNavItems(ITEMS, null).map(item => item.label)).toEqual(['Головна']);
  });

  it('adds the items of the user role @BKG-AUTH-001', () => {
    expect(listVisibleNavItems(ITEMS, UserRole.Receptionist).map(item => item.label)).toEqual([
      'Головна',
      'Бронювання',
    ]);
  });
});
