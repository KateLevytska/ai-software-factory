import { UserRole } from '@core/auth/user-role.enum';

/** The signed-in user the header shows; the session maps its user and role to it. */
export interface HeaderUser {
  readonly firstName: string;
  readonly lastName: string;
  readonly email: string;
  /** The role as the API names it ("RECEPTIONIST"): which menu items the user gets. */
  readonly role: UserRole;
  /** The role in words, in the product's language ("Customer"). */
  readonly roleLabel: string;
}
