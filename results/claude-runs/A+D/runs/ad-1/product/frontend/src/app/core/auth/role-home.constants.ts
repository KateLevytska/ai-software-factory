import { AppRoute } from '@core/routing/app-route.enum';
import { UserRole } from './user-role.enum';
import { buildRouteCommands } from '@core/routing/build-route-commands.util';

/** Where each role lands after signing in: the role comes from the API, never from the client. */
export const ROLE_HOME: Readonly<Record<UserRole, readonly string[]>> = {
  [UserRole.Customer]: ['/'],
  [UserRole.Receptionist]: buildRouteCommands(AppRoute.Reception),
  [UserRole.Admin]: buildRouteCommands(AppRoute.AdminHotels),
};
