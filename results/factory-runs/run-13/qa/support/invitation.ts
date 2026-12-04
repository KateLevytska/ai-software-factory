import type { APIRequestContext } from '@playwright/test';
import { AccountRole, generateEmail, generateStrongPassword } from './accounts.ts';
import { createHotel, type HotelDesk } from './hotels.ts';
import { buildUnissuedCode } from './password-reset.ts';
import { AppRoute } from './routes.ts';
import {
  buildInvitationAcceptance,
  createInvitedStaff,
  type InvitationAcceptance,
} from './staff.ts';

/** The words of the invitation page `/invitation` in the product's language (uk-UA), as the approved design writes them. */
export const INVITATION_TEXT = {
  heading: 'Прийміть запрошення',
  submitLabel: 'Прийняти',
};

/** Where an invited person of each role lands after accepting (UC-21). */
export const INVITED_LANDINGS = [
  { role: AccountRole.Admin, landing: AppRoute.AdminHotels },
  { role: AccountRole.Receptionist, landing: AppRoute.Reception },
] as const;

/**
 * An admin invites a new person of the role as the product does (a receptionist gets a new hotel to
 * serve) and returns what the invited person types: the e-mail, the code the stub mailer wrote, a
 * name and a password. `overrides` change what a test is about.
 */
export async function createInvitation(
  api: APIRequestContext,
  desk: HotelDesk,
  invited: { role: AccountRole; overrides?: Partial<InvitationAcceptance> }
): Promise<InvitationAcceptance> {
  const { role, overrides } = invited;
  const hotelIds =
    role === AccountRole.Receptionist ? [(await createHotel(api, desk)).id] : undefined;
  const member = await createInvitedStaff(api, desk, { role, hotelIds });
  return buildInvitationAcceptance(api, member.email, overrides);
}

/** What an invited person types when no request will be made: a new e-mail, a code of the right length nobody issued, a name and a strong password. */
export function buildInvitationForm(
  overrides: Partial<InvitationAcceptance> = {}
): InvitationAcceptance {
  return {
    email: generateEmail(),
    code: buildUnissuedCode(),
    firstName: 'Ivan',
    lastName: 'Petrenko',
    password: generateStrongPassword(),
    ...overrides,
  };
}
