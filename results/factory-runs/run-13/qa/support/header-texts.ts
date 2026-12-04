import { AccountRole } from './accounts.ts';
import { AppRoute, ShellRoute } from './routes.ts';
import { SHELL_TEXT } from './shell-texts.ts';

/** Who looks at the header: a visitor, or a user of one role. */
export enum Viewer {
  Visitor = 'visitor',
  Customer = 'customer',
  Receptionist = 'receptionist',
  Admin = 'admin',
}

/** The role a viewer signs in with; a visitor has none. */
export const VIEWER_ROLE: Record<Viewer, AccountRole | undefined> = {
  [Viewer.Visitor]: undefined,
  [Viewer.Customer]: AccountRole.Customer,
  [Viewer.Receptionist]: AccountRole.Receptionist,
  [Viewer.Admin]: AccountRole.Admin,
};

interface NavItemText {
  name: string;
  href: string;
}

const HOME: NavItemText = { name: SHELL_TEXT.home, href: ShellRoute.Home };
const HOTELS: NavItemText = { name: 'Готелі', href: ShellRoute.Hotels };
const BOOKINGS: NavItemText = { name: 'Бронювання', href: AppRoute.Reception };

/** The menu of each viewer, in the order the approved design (shell, section 5) lists it. */
export const VIEWER_NAV: Record<Viewer, NavItemText[]> = {
  [Viewer.Visitor]: [HOME, HOTELS],
  [Viewer.Customer]: [HOME, HOTELS],
  [Viewer.Receptionist]: [HOME, HOTELS, BOOKINGS],
  [Viewer.Admin]: [
    HOME,
    HOTELS,
    { name: 'Готелі й номери', href: AppRoute.AdminHotels },
    { name: 'Співробітники', href: ShellRoute.AdminStaff },
    { name: 'Звіти', href: ShellRoute.AdminReports },
  ],
};

/** The bookings item that only a receptionist is offered. */
export const BOOKINGS_ITEM = BOOKINGS.name;

/** The role as the user menu writes it in brackets. */
export const ROLE_WORD: Record<AccountRole, string> = {
  [AccountRole.Customer]: 'Клієнт',
  [AccountRole.Receptionist]: 'Рецепціоніст',
  [AccountRole.Admin]: 'Адміністратор',
};

/** The first and last name of a user the test creates: letters only, so that the name is the test's own. */
export function buildPersonName(token: string): { firstName: string; lastName: string } {
  return { firstName: `Ihor${token}`, lastName: `Koval${token}` };
}
