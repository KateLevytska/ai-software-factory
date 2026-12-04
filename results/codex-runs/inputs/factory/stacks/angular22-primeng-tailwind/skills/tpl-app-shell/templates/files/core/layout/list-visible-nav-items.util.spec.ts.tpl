import { describe, it, expect } from 'vitest';
import { listVisibleNavItems } from './list-visible-nav-items.util';
import { NavItem } from './models/nav-item.model';

/** The product's roles come from `UserRole` (tpl-role-guard); the spec names its own. */
enum MenuRole {
  Receptionist = 'RECEPTIONIST',
  Admin = 'ADMIN',
}

const ITEMS: NavItem[] = [
  { label: 'Головна', link: ['/'] },
  { label: 'Бронювання', link: ['/reception'], roles: [MenuRole.Receptionist] },
  { label: 'Персонал', link: ['/admin', 'staff'], roles: [MenuRole.Admin] },
];

describe('listVisibleNavItems', () => {
  it('shows a guest only the items of everyone', () => {
    expect(listVisibleNavItems(ITEMS, null).map(item => item.label)).toEqual(['Головна']);
  });

  it('adds the items of the user role', () => {
    expect(listVisibleNavItems(ITEMS, MenuRole.Receptionist).map(item => item.label)).toEqual(['Головна', 'Бронювання']);
  });
});
