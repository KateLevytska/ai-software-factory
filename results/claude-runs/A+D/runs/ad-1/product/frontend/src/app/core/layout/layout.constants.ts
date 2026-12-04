import { UserRole } from '@core/auth/user-role.enum';
import { AppRoute } from '@core/routing/app-route.enum';
import { NavItem } from './models/nav-item.model';
import { LAYOUT_LINKS } from './layout.config';
import { COMMON_TEXT, FIELD_TEXT } from '@shared/models/field-texts.constants';
import { buildRouteCommands } from '@core/routing/build-route-commands.util';

/** Texts of the shell (FE-TEXT-01). */
export const LAYOUT_TEXT = {
  mainNav: 'Головне меню',
  signIn: FIELD_TEXT.signIn,
  openMenu: 'Відкрити меню',
  closeMenu: 'Закрити меню',
  userMenu: 'Ваш обліковий запис',
  profile: COMMON_TEXT.myProfile,
  signOut: 'Вийти',
  rights: 'Усі права захищені.',
} as const;

/** A role in words, as the header and the profile name it. */
export const ROLE_LABELS: Readonly<Record<UserRole, string>> = {
  [UserRole.Customer]: 'Гість',
  [UserRole.Receptionist]: 'Адміністратор рецепції',
  [UserRole.Admin]: 'Адміністратор',
};

/** The header's menu, in its order; a role's pages only for that role (DEF-UI-03). */
export const NAV_ITEMS: readonly NavItem[] = [
  { label: 'Головна', link: LAYOUT_LINKS.home },
  { label: COMMON_TEXT.hotels, link: buildRouteCommands(AppRoute.Hotels) },
  {
    label: COMMON_TEXT.bookings,
    link: buildRouteCommands(AppRoute.Reception),
    roles: [UserRole.Receptionist],
  },
  {
    label: COMMON_TEXT.hotelsAndRooms,
    link: buildRouteCommands(AppRoute.AdminHotels),
    roles: [UserRole.Admin],
  },
  {
    label: COMMON_TEXT.staff,
    link: buildRouteCommands(AppRoute.AdminStaff),
    roles: [UserRole.Admin],
  },
  {
    label: COMMON_TEXT.reports,
    link: buildRouteCommands(AppRoute.AdminReports),
    roles: [UserRole.Admin],
  },
];
