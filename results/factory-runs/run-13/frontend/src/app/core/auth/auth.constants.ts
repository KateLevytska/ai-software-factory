import { AppRoute } from '@core/routing/app-route.enum';
import { UserRole } from './user-role.enum';

/** The area each role lands in: where a guard sends a person who may not see a page (FE-CQ-02). */
export const ROLE_AREAS: Record<UserRole, AppRoute> = {
  [UserRole.Customer]: AppRoute.Profile,
  [UserRole.Receptionist]: AppRoute.Reception,
  [UserRole.Admin]: AppRoute.AdminHotels,
};

/** The roles the product notifies (BKG-NTF-001): only they have a bell, and nothing is asked of the API for any other. */
export const NOTIFIED_ROLES: readonly UserRole[] = [UserRole.Customer, UserRole.Receptionist];

/** A role that has a bell: the words and the links of a notification depend on it. */
export type NotifiedRole = UserRole.Customer | UserRole.Receptionist;
