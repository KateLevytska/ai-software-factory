import type { APIRequestContext, APIResponse } from '@playwright/test';
import {
  AccountRole,
  generateEmail,
  generateStrongPassword,
  joinEmail,
  readTestEmailDomain,
} from './accounts.ts';
import type { AccountStatus, Made, Session } from './accounts.ts';
import {
  buildOptionalBearer,
  hasStatus,
  HttpStatus,
  listProblemFields,
  readProblem,
} from './http.ts';
import { listCodeEmails } from './registration.ts';
import type { SentEmail } from './registration.ts';

const INVITATION_CODE_KIND = 'INVITATION_CODE';

/** The body of POST /admin/staff (contract `StaffInvite`). */
export interface StaffInvite {
  email: string;
  role: AccountRole;
  hotelIds?: string[];
}

/** A member of the staff as the admin reads it (contract `StaffMember`). */
export interface StaffMember {
  id: string;
  firstName: string | null;
  lastName: string | null;
  email: string;
  role: AccountRole;
  hotels: { id: string; name: string }[];
  createdAt: string;
  status: AccountStatus;
  lastSignInAt: string | null;
}

/** A page of the staff (contract `StaffPage`). */
export interface StaffPage {
  items: StaffMember[];
  total: number;
  page: number;
  size: number;
}

/** The query of GET /admin/staff: a value, or the several values of a repeated parameter. */
export type StaffQuery = Record<string, string | number | boolean> | URLSearchParams;

/** The body of POST /auth/invitations/accept (contract `InvitationAcceptance`). */
export interface InvitationAcceptance {
  email: string;
  code: string;
  firstName: string;
  lastName: string;
  password: string;
}

/** Who sends an admin request: the API and the admin's access token, and the `made` that cleans up what it adds. */
export interface StaffDesk {
  token: string;
  made: Made;
}

/** A valid invitation of an admin with a new e-mail; `overrides` change what a test is about. */
export function buildStaffInvite(overrides: Partial<StaffInvite> = {}): StaffInvite {
  return { email: generateEmail(), role: AccountRole.Admin, ...overrides };
}

/** A new e-mail of the test domain that holds `token` in its local part, so a search for the token finds it. */
export function buildTokenEmail(token: string, suffix: string): string {
  return joinEmail(`qa-${token}-${suffix}`, readTestEmailDomain());
}

/** POST /admin/staff with any body, answered as it is; no token sends no session. */
export async function sendStaffInvite(
  api: APIRequestContext,
  token: string | undefined,
  data: object
): Promise<APIResponse> {
  return api.post('admin/staff', { headers: buildOptionalBearer(token), data });
}

/** Reads the member a successful invitation (201) answered with and registers the account for the cleanup. */
export async function readInvitedMember(response: APIResponse, made: Made): Promise<StaffMember> {
  if (!hasStatus(response, HttpStatus.Created))
    throw new Error(`POST /admin/staff answered ${response.status()}: ${await response.text()}`);
  const member = (await response.json()) as StaffMember;
  made.userIds.push(member.id);
  return member;
}

/** Invites a member of staff as the admin does, checks it was accepted (201) and registers the account for the cleanup. */
export async function createInvitedStaff(
  api: APIRequestContext,
  desk: StaffDesk,
  overrides: Partial<StaffInvite> = {}
): Promise<StaffMember> {
  return readInvitedMember(
    await sendStaffInvite(api, desk.token, buildStaffInvite(overrides)),
    desk.made
  );
}

/** GET /admin/staff with a query, answered as it is; no token sends no session. */
export async function sendStaffList(
  api: APIRequestContext,
  token: string | undefined,
  query: StaffQuery = {}
): Promise<APIResponse> {
  return api.get('admin/staff', { headers: buildOptionalBearer(token), params: query });
}

/** The page of the staff a list answered with (its status is asserted by the test that asked). */
export async function readStaffBody(response: APIResponse): Promise<StaffPage> {
  return (await response.json()) as StaffPage;
}

/** A page of the staff, checked 200. */
export async function expectStaffPage(
  api: APIRequestContext,
  token: string,
  query: StaffQuery = {}
): Promise<StaffPage> {
  const response = await sendStaffList(api, token, query);
  if (!hasStatus(response, HttpStatus.Ok))
    throw new Error(`GET /admin/staff answered ${response.status()}: ${await response.text()}`);
  return (await response.json()) as StaffPage;
}

/** The e-mails of the invitation codes the stub mailer wrote to an address, newest first. */
export async function listInvitationEmails(
  api: APIRequestContext,
  to: string
): Promise<SentEmail[]> {
  return listCodeEmails(api, to, INVITATION_CODE_KIND);
}

/** The code of the newest invitation e-mail sent to an address; throws when none was sent. */
export async function readInvitationCode(api: APIRequestContext, to: string): Promise<string> {
  const [newest] = await listInvitationEmails(api, to);
  if (!newest?.code) throw new Error(`no invitation code was sent to ${to}`);
  return newest.code;
}

/** POST /auth/invitations/code with any body, answered as it is. */
export async function sendInvitationCodeRequest(
  api: APIRequestContext,
  data: object
): Promise<APIResponse> {
  return api.post('auth/invitations/code', { data });
}

/** Asks for a new invitation code, checks it was accepted (204) and returns the code the mailer wrote. */
export async function createInvitationCode(api: APIRequestContext, email: string): Promise<string> {
  const response = await sendInvitationCodeRequest(api, { email });
  if (!hasStatus(response, HttpStatus.NoContent))
    throw new Error(
      `POST /auth/invitations/code answered ${response.status()}: ${await response.text()}`
    );
  return readInvitationCode(api, email);
}

/** POST /auth/invitations/accept with any body, answered as it is. */
export async function sendInvitationAcceptance(
  api: APIRequestContext,
  data: object
): Promise<APIResponse> {
  return api.post('auth/invitations/accept', { data });
}

/** A valid acceptance of an invitation: the code the mailer wrote to the e-mail, a name and a password. */
export async function buildInvitationAcceptance(
  api: APIRequestContext,
  email: string,
  overrides: Partial<InvitationAcceptance> = {}
): Promise<InvitationAcceptance> {
  return {
    email,
    code: await readInvitationCode(api, email),
    firstName: 'Olena',
    lastName: 'Koval',
    password: generateStrongPassword(),
    ...overrides,
  };
}

/**
 * SET-UP ONLY: makes an invited account ACTIVE and returns its session. A test whose outcome is the
 * acceptance sends it with `sendInvitationAcceptance` and asserts the answer itself. The product's
 * clock is shared, and a clock test of another spec running at the same time can expire the code
 * between its mailing and its use, so a refusal at the field `code` is answered by asking for a
 * new code once; any other refusal is an error at once.
 */
export async function createActiveStaff(
  api: APIRequestContext,
  email: string,
  overrides: Partial<InvitationAcceptance> = {}
): Promise<Session> {
  let response = await sendInvitationAcceptance(
    api,
    await buildInvitationAcceptance(api, email, overrides)
  );
  if (
    hasStatus(response, HttpStatus.Unprocessable) &&
    listProblemFields(await readProblem(response)).includes('code')
  ) {
    await createInvitationCode(api, email);
    response = await sendInvitationAcceptance(
      api,
      await buildInvitationAcceptance(api, email, overrides)
    );
  }
  if (!hasStatus(response, HttpStatus.Ok))
    throw new Error(
      `POST /auth/invitations/accept answered ${response.status()}: ${await response.text()}`
    );
  return (await response.json()) as Session;
}
