import { ROLE_LABELS } from '@core/layout/layout.constants';
import { UserRole } from '@core/auth/user-role.enum';
import { BadgeVariant } from '@shared/models/badge-variant.enum';
import type { ProfileViewModel } from '@shared/models/profile.model';
import { PROFILE_TEXT } from '../models/profile.constants';
import type { ProfileCardViewModel } from '../models/profile-view.model';

/** The first letters of the first and last name, upper case, as the avatar shows them without a photo (DEF-ACC-11). */
function findInitials(firstName: string, lastName: string): string {
  return [firstName, lastName]
    .map(name => name.trim().charAt(0))
    .join('')
    .toUpperCase();
}

/**
 * What the profile page shows of the person (AC-1): the full name with the role in words, the
 * initials, the e-mail with whether it is confirmed, the form's current values (DEF-FORM-03), and a
 * lead that speaks of bookings only to a customer, the one who has them.
 */
export function buildProfileView(profile: ProfileViewModel): ProfileCardViewModel {
  return {
    fullName: `${profile.firstName} ${profile.lastName}`,
    roleLabel: ROLE_LABELS[profile.role],
    initials: findInitials(profile.firstName, profile.lastName),
    photo: profile.photo,
    email: profile.email,
    emailStateText: profile.emailConfirmed
      ? PROFILE_TEXT.emailConfirmed
      : PROFILE_TEXT.emailNotConfirmed,
    emailStateVariant: profile.emailConfirmed ? BadgeVariant.Success : BadgeVariant.Default,
    lead: profile.role === UserRole.Customer ? PROFILE_TEXT.lead : PROFILE_TEXT.staffLead,
    formValue: {
      firstName: profile.firstName,
      lastName: profile.lastName,
      phone: profile.phone ?? '',
    },
  };
}
