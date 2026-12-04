import { ProfileViewModel } from '@shared/models/profile.model';
import { ROLE_LABELS } from './layout.constants';
import { HeaderUser } from './models/header-user.model';

/** What the header shows of a signed-in person: the name, the e-mail, and the role as the API names it and in words. */
export function buildHeaderUser(
  person: Pick<ProfileViewModel, 'firstName' | 'lastName' | 'email' | 'role'>
): HeaderUser {
  return {
    firstName: person.firstName,
    lastName: person.lastName,
    email: person.email,
    role: person.role,
    roleLabel: ROLE_LABELS[person.role],
  };
}
