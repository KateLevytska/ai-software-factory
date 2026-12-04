import { randomUUID } from 'node:crypto';
import type { APIRequestContext } from '@playwright/test';
import {
  AccountRole,
  generateStrongPassword,
  signIn,
  type AccountStatus,
  type Made,
  type Session,
  type TestUser,
} from './accounts.ts';
import {
  buildTokenEmail,
  createActiveStaff,
  createInvitedStaff,
  expectStaffPage,
  type StaffMember,
} from './staff.ts';
import { createStaffTarget, findListedMember } from './staff-status.ts';

const TOKEN_LENGTH = 12;

/** The admin a staff test signs in as: their session, their access token (what the admin operations take as `token`) and the word every account of the test has in its e-mail. */
export interface StaffRoom {
  word: string;
  session: Session;
  token: string;
  made: Made;
}

/** The names and hotel of a receptionist who accepted the invitation and signed in. */
export interface NamedReceptionist {
  suffix: string;
  hotelId: string;
  firstName: string;
  lastName: string;
  /** The password they set; a test that signs them in again passes its own. */
  password?: string;
}

/** A word every account of one test has in its e-mail, so the page's search shows only that test's accounts. */
export function buildStaffToken(): string {
  return randomUUID().replaceAll('-', '').slice(0, TOKEN_LENGTH);
}

/** The suffix that makes the test's address exactly `length` characters long (the account's own part of its e-mail). */
export function buildPaddingSuffix(token: string, length: number): string {
  return 'a'.repeat(length - buildTokenEmail(token, '').length);
}

/** An address of the test domain with exactly `length` characters that holds the token, matching the e-mail pattern. */
export function buildPaddedTokenEmail(token: string, length: number): string {
  return buildTokenEmail(token, buildPaddingSuffix(token, length));
}

/** `count` receptionists (ACTIVE unless a status is given) whose e-mails hold the room's word. */
export async function createStaffMembers(
  api: APIRequestContext,
  room: Pick<StaffRoom, 'word' | 'made'>,
  crowd: { count: number; status?: AccountStatus }
): Promise<TestUser[]> {
  return Promise.all(
    Array.from({ length: crowd.count }, (_, index) =>
      createStaffTarget(api, room.made, {
        status: crowd.status,
        token: room.word,
        suffix: `m${index}`,
      })
    )
  );
}

/** A receptionist of a hotel as the room's admin invites them, who accepted the invitation and signed in; the member as the admin's list reads them. */
export async function createNamedReceptionist(
  api: APIRequestContext,
  room: StaffRoom,
  named: NamedReceptionist
): Promise<StaffMember> {
  const email = buildTokenEmail(room.word, named.suffix);
  const desk = room;
  const invited = await createInvitedStaff(api, desk, {
    role: AccountRole.Receptionist,
    email,
    hotelIds: [named.hotelId],
  });
  const password = named.password ?? generateStrongPassword();
  await createActiveStaff(api, email, {
    firstName: named.firstName,
    lastName: named.lastName,
    password,
  });
  await signIn(api, email, password);
  const member = await findListedMember(api, room.token, { user: invited });
  if (!member) throw new Error(`${email} is not in the list after signing in`);
  return member;
}

/** Registers an account the page added for the cleanup after the test: its id is read from the admin's list by its e-mail. */
export async function registerListedAccount(
  api: APIRequestContext,
  room: StaffRoom,
  email: string
): Promise<StaffMember> {
  const page = await expectStaffPage(api, room.token, { query: email });
  const member = page.items.find(item => item.email === email);
  if (!member) throw new Error(`${email} is not in the staff list`);
  room.made.userIds.push(member.id);
  return member;
}
