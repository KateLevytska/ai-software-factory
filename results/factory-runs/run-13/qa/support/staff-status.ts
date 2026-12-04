import type { APIRequestContext, APIResponse } from '@playwright/test';
import { AccountRole, AccountStatus, createTestUser } from './accounts.ts';
import type { Made, TestUser } from './accounts.ts';
import { buildOptionalBearer, hasStatus, HttpStatus } from './http.ts';
import { buildTokenEmail, expectStaffPage } from './staff.ts';
import type { StaffMember } from './staff.ts';

/** The three operations that change the status of staff accounts (`POST /admin/staff/{action}`). */
export enum StaffAction {
  Block = 'block',
  Unblock = 'unblock',
  Archive = 'archive',
}

/** One request to change statuses: the operation and the body, sent with the caller's token (none sends no session). */
export interface StatusChange {
  action: StaffAction;
  data: object;
}

/** Who is looked up in the list: the account, and whether the archive is read instead of the staff. */
export interface ListedAccount {
  user: Pick<TestUser, 'id' | 'email'>;
  archived?: boolean;
}

/** POST /admin/staff/{action} with any body, answered as it is. */
export async function sendStaffStatus(
  api: APIRequestContext,
  token: string | undefined,
  change: StatusChange
): Promise<APIResponse> {
  return api.post(`admin/staff/${change.action}`, {
    headers: buildOptionalBearer(token),
    data: change.data,
  });
}

/** Changes the status of accounts as the admin does, checks it was accepted (200) and returns the members the answer lists. */
export async function changeStaffStatus(
  api: APIRequestContext,
  token: string,
  change: { action: StaffAction; ids: string[] }
): Promise<StaffMember[]> {
  const response = await sendStaffStatus(api, token, {
    action: change.action,
    data: { ids: change.ids },
  });
  if (!hasStatus(response, HttpStatus.Ok))
    throw new Error(
      `POST /admin/staff/${change.action} answered ${response.status()}: ${await response.text()}`
    );
  return ((await response.json()) as { items: StaffMember[] }).items;
}

/** The member the list (or the archive) holds for an account, or undefined when that list does not hold it. */
export async function findListedMember(
  api: APIRequestContext,
  token: string,
  target: ListedAccount
): Promise<StaffMember | undefined> {
  const page = await expectStaffPage(api, token, {
    query: target.user.email,
    archived: target.archived ?? false,
  });
  return page.items.find(member => member.id === target.user.id);
}

/** The status the list (or the archive) shows for an account; throws when that list does not hold it. */
export async function readListedStatus(
  api: APIRequestContext,
  token: string,
  target: ListedAccount
): Promise<AccountStatus> {
  const member = await findListedMember(api, token, target);
  if (!member) throw new Error(`${target.user.email} is not in the list asked for`);
  return member.status;
}

/** What a test needs of an account of the staff; the rest is test support's own (an ACTIVE receptionist who is signed in). */
export interface StaffTargetOptions {
  role?: AccountRole;
  status?: AccountStatus;
  firstName?: string;
  lastName?: string;
  /** With `suffix`: the e-mail holds the token (the word the page's search finds), see `buildTokenEmail`. */
  token?: string;
  suffix?: string;
}

/** An account of the staff created through test support (cleaned up with `made`): a receptionist unless the role says otherwise. */
export async function createStaffTarget(
  api: APIRequestContext,
  made: Made,
  options: StaffTargetOptions = {}
): Promise<TestUser> {
  return createTestUser(api, made, {
    role: options.role ?? AccountRole.Receptionist,
    status: options.status,
    firstName: options.firstName,
    lastName: options.lastName,
    email:
      options.token === undefined
        ? undefined
        : buildTokenEmail(options.token, options.suffix ?? ''),
  });
}

/** What each operation does: the status an account is in before it, and the one it has after it. */
export const STATUS_CHANGES = [
  { action: StaffAction.Block, from: AccountStatus.Active, to: AccountStatus.Blocked },
  { action: StaffAction.Unblock, from: AccountStatus.Blocked, to: AccountStatus.Active },
  { action: StaffAction.Archive, from: AccountStatus.Active, to: AccountStatus.Archived },
];

/** The status of an account wherever the admin lists it: the staff first, then the archive; throws when neither holds it. */
export async function readAccountStatus(
  api: APIRequestContext,
  token: string,
  user: Pick<TestUser, 'id' | 'email'>
): Promise<AccountStatus> {
  const member =
    (await findListedMember(api, token, { user })) ??
    (await findListedMember(api, token, { user, archived: true }));
  if (!member) throw new Error(`${user.email} is in neither the staff list nor the archive`);
  return member.status;
}

/** The operations that end an account (its sessions with it): block and archive. */
export const CLOSING_CHANGES = STATUS_CHANGES.filter(
  change => change.action !== StaffAction.Unblock
);
