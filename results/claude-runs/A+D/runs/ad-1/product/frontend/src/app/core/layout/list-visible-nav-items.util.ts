import { UserRole } from '@core/auth/user-role.enum';
import { NavItem } from './models/nav-item.model';

/** The menu items a user may use: those of everyone, and those of their role once signed in. */
export function listVisibleNavItems(items: readonly NavItem[], role: UserRole | null): NavItem[] {
  return items.filter(item => !item.roles || (role !== null && item.roles.includes(role)));
}
