import { UserRole } from '@core/auth/user-role.enum';
import { COMMON_TEXT } from '@shared/models/common-text.constants';
import { NavItem } from './models/nav-item.model';
import { LAYOUT_LINKS } from './layout.config';

/** Texts of the shell (FE-TEXT-01), in the language of `identity.locale`; the header's and its menus' words are `MENU_TEXT`. */
export const LAYOUT_TEXT = {
  home: COMMON_TEXT.home,
  hotels: COMMON_TEXT.hotels,
  bookings: COMMON_TEXT.bookings,
  adminHotels: 'Готелі й номери',
  adminStaff: 'Співробітники',
  adminReports: 'Звіти',
  signOutFailed: 'Не вдалося завершити сеанс на сервері, але на цьому пристрої ви вийшли.',
} as const;

/** The role in words, as the user menu shows it in brackets after the name (FE-CQ-02). */
export const ROLE_LABELS: Record<UserRole, string> = {
  [UserRole.Customer]: 'Клієнт',
  [UserRole.Receptionist]: COMMON_TEXT.receptionist,
  [UserRole.Admin]: 'Адміністратор',
};

/**
 * The header's menu, in its order: the pages of everyone, then those of a role — the front desk's
 * bookings for a receptionist, the admin's hotels and rooms, staff and reports for an admin (an
 * admin has no bookings, P-01 Q-9). A new page adds one item with its roles.
 */
export const NAV_ITEMS: readonly NavItem[] = [
  { label: LAYOUT_TEXT.home, link: LAYOUT_LINKS.home },
  { label: LAYOUT_TEXT.hotels, link: LAYOUT_LINKS.hotels },
  { label: LAYOUT_TEXT.bookings, link: LAYOUT_LINKS.bookings, roles: [UserRole.Receptionist] },
  { label: LAYOUT_TEXT.adminHotels, link: LAYOUT_LINKS.adminHotels, roles: [UserRole.Admin] },
  { label: LAYOUT_TEXT.adminStaff, link: LAYOUT_LINKS.adminStaff, roles: [UserRole.Admin] },
  { label: LAYOUT_TEXT.adminReports, link: LAYOUT_LINKS.adminReports, roles: [UserRole.Admin] },
];
