import { NavItem } from './models/nav-item.model';
import { LAYOUT_LINKS } from './layout.config';

/** Texts of the shell (FE-TEXT-01); translate them to the product's language. */
export const LAYOUT_TEXT = {
  mainNav: 'Main menu',
  signIn: 'Sign in',
  openMenu: 'Open the menu',
  closeMenu: 'Close the menu',
  userMenu: 'Your account',
  profile: 'My profile',
  signOut: 'Sign out',
  rights: 'All rights reserved.',
} as const;

/**
 * The header's menu, in its order; a new page adds one item. A page of one role (the front desk,
 * the admin's staff and reports) names its roles: `{ label: 'Bookings', link: …, roles: [UserRole.Receptionist] }`.
 */
export const NAV_ITEMS: readonly NavItem[] = [{ label: 'Home', link: LAYOUT_LINKS.home }];
