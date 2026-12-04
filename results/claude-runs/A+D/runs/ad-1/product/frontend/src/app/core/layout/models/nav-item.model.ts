import { UserRole } from '@core/auth/user-role.enum';

/** One item of the header's menu: its label, the route it opens and, for a role's page, its roles. */
export interface NavItem {
  readonly label: string;
  readonly link: readonly string[];
  /**
   * Shown only to signed-in users with one of these roles; none: to everyone. The first page of a
   * role types it as `UserRole` (`core/auth/user-role.enum.ts`, tpl-role-guard): `[UserRole.Admin]`.
   */
  readonly roles?: readonly UserRole[];
}
