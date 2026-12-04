import { randomUUID } from 'node:crypto';
import http from 'node:http';
import { expect, type APIRequestContext, type APIResponse } from '@playwright/test';
import {
  AccountRole,
  createTestUser,
  endSession,
  readSession,
  type Made,
  type TestUser,
  type TestUserOptions,
} from './accounts.ts';
import { buildBearer, buildOptionalBearer, hasStatus, HttpStatus, type Problem } from './http.ts';
import { readApiUrl } from './network.ts';
import { buildHeaders, type BuiltPhoto, type PhotoPaths, type SendOptions } from './photos.ts';
import { listCodeEmails, type SentEmail } from './registration.ts';

const EMAIL_CHANGE_CODE_KIND = 'EMAIL_CHANGE_CODE';

/** What GET /me answers with: the own profile (contract `Profile`). */
export interface Profile {
  id: string;
  role: AccountRole;
  firstName: string;
  lastName: string;
  email: string;
  emailConfirmed: boolean;
  phone: string | null;
  photo?: PhotoPaths;
}

/** The three fields PUT /me saves together. */
export interface ProfileFields {
  firstName: string;
  lastName: string;
  phone: string | null;
}

/** A user made by test support with the access token of the session it was made with. */
export interface SignedInUser {
  user: TestUser;
  token: string;
  made: Made;
}

/** A customer made by test support with the access token of the session it came with. */
export interface SignedInCustomer {
  user: TestUser;
  accessToken: string;
}

/** A way of having no session: the token it would send (none at all, or one that is no longer valid). */
export interface NoSessionRow {
  name: string;
  buildToken: (api: APIRequestContext, made: Made) => Promise<string | undefined>;
}

/**
 * Creates a user through test support (cleaned up with `made`) and returns it with its access token:
 * a role alone, or the options of `createTestUser` when the test names the user (its names, say).
 */
export async function createSignedInUser(
  api: APIRequestContext,
  made: Made,
  who: AccountRole | TestUserOptions
): Promise<SignedInUser> {
  const user = await createTestUser(api, made, typeof who === 'string' ? { role: who } : who);
  return { user, token: readSession(user).accessToken, made };
}

/** Creates a customer through test support and returns it with its access token. */
export async function createSignedInCustomer(
  api: APIRequestContext,
  made: Made
): Promise<SignedInCustomer> {
  const { user, token } = await createSignedInUser(api, made, AccountRole.Customer);
  return { user, accessToken: token };
}

/** The ways to have no session: no token, a token nobody issued, the token of a session that was ended. */
export const NO_SESSION_ROWS: NoSessionRow[] = [
  { name: 'no token', buildToken: () => Promise.resolve(undefined) },
  { name: 'an unknown token', buildToken: () => Promise.resolve(randomUUID()) },
  {
    name: 'the token of an ended session',
    buildToken: async (api, made) => {
      const { accessToken } = await createSignedInCustomer(api, made);
      await endSession(api, accessToken);
      return accessToken;
    },
  },
];

/** GET /me, answered as it is; no token sends no session. */
export async function sendProfileRead(
  api: APIRequestContext,
  token?: string
): Promise<APIResponse> {
  return api.get('me', { headers: token ? buildBearer(token) : {} });
}

/** GET /me with an access token, answered as it is. */
export async function sendProfileRequest(
  api: APIRequestContext,
  accessToken: string
): Promise<APIResponse> {
  return sendProfileRead(api, accessToken);
}

/** GET /me, checks it was answered 200 and returns the profile. */
export async function readProfile(api: APIRequestContext, token: string): Promise<Profile> {
  const response = await sendProfileRead(api, token);
  if (!hasStatus(response, HttpStatus.Ok))
    throw new Error(`GET /me answered ${response.status()}: ${await response.text()}`);
  return (await response.json()) as Profile;
}

/** POST /me/email-change with any body and, when given, an access token; answered as it is. */
export async function sendEmailChangeRequest(
  api: APIRequestContext,
  accessToken: string | undefined,
  data: object
): Promise<APIResponse> {
  return api.post('me/email-change', { headers: buildOptionalBearer(accessToken), data });
}

/** POST /me/email-change/confirm with any body and, when given, an access token; answered as it is. */
export async function sendEmailChangeConfirmation(
  api: APIRequestContext,
  accessToken: string | undefined,
  data: object
): Promise<APIResponse> {
  return api.post('me/email-change/confirm', { headers: buildOptionalBearer(accessToken), data });
}

/** The e-mail-change code e-mails the stub mailer wrote to an address, newest first. */
export async function listEmailChangeEmails(
  api: APIRequestContext,
  to: string
): Promise<SentEmail[]> {
  return listCodeEmails(api, to, EMAIL_CHANGE_CODE_KIND);
}

/** Asks for the change to a new e-mail, checks it was accepted (204) and returns the code the mailer wrote to it. */
export async function createEmailChangeCode(
  api: APIRequestContext,
  accessToken: string,
  newEmail: string
): Promise<string> {
  const response = await sendEmailChangeRequest(api, accessToken, { email: newEmail });
  if (!hasStatus(response, HttpStatus.NoContent))
    throw new Error(
      `POST /me/email-change answered ${response.status()}: ${await response.text()}`
    );
  return readEmailChangeCode(api, newEmail);
}

/** Changes the e-mail the way a user does (a code to the new one, then the code), checks it was accepted and returns the profile. */
export async function changeEmail(
  api: APIRequestContext,
  accessToken: string,
  newEmail: string
): Promise<Profile> {
  const code = await createEmailChangeCode(api, accessToken, newEmail);
  const response = await sendEmailChangeConfirmation(api, accessToken, { code });
  if (!hasStatus(response, HttpStatus.Ok))
    throw new Error(
      `POST /me/email-change/confirm answered ${response.status()}: ${await response.text()}`
    );
  return (await response.json()) as Profile;
}

/** PUT /me with any body, answered as it is; no token sends no session. */
export async function sendProfileUpdate(
  api: APIRequestContext,
  token: string | undefined,
  data: object
): Promise<APIResponse> {
  return api.put('me', { headers: token ? buildBearer(token) : {}, data });
}

/** PUT /me/photo with raw bytes, answered as it is; the Content-Type is the type's own unless `contentType` says otherwise. */
export async function sendProfilePhoto(
  api: APIRequestContext,
  bytes: Buffer,
  options: SendOptions
): Promise<APIResponse> {
  return api.put('me/photo', { headers: buildHeaders(options), data: bytes });
}

/** Replaces the own photo, checks it was accepted (200), registers the photo for the cleanup and returns the profile. */
export async function replaceProfilePhoto(
  api: APIRequestContext,
  owner: SignedInUser,
  photo: BuiltPhoto
): Promise<Profile> {
  const response = await sendProfilePhoto(api, photo.bytes, {
    token: owner.token,
    format: photo.format,
  });
  if (!hasStatus(response, HttpStatus.Ok))
    throw new Error(`PUT /me/photo answered ${response.status()}: ${await response.text()}`);
  const profile = (await response.json()) as Profile;
  if (profile.photo) owner.made.photoIds.push(profile.photo.id);
  return profile;
}

/** PUT /me/password with any body, answered as it is; no token sends no session. */
export async function sendPasswordChange(
  api: APIRequestContext,
  token: string | undefined,
  data: object
): Promise<APIResponse> {
  return api.put('me/password', { headers: token ? buildBearer(token) : {}, data });
}

/** The profile a response (200) carries in its body. */
export async function readProfileBody(response: APIResponse): Promise<Profile> {
  return (await response.json()) as Profile;
}

/** The fields PUT /me saves, named as the body names them. */
export enum ProfileField {
  FirstName = 'firstName',
  LastName = 'lastName',
  Phone = 'phone',
}

/** What an upload over the limit came to: the status and the body the server answered with, or the last transport error when no attempt got an answer. */
export interface PhotoAttempt {
  status?: number;
  problem?: Problem;
  dropped?: string;
}

const PHOTO_SEND_ATTEMPTS = 3;

interface RawAnswer {
  status: number;
  body: string;
}

function sendRawPhoto(
  url: URL,
  bytes: Buffer,
  headers: Record<string, string>
): Promise<RawAnswer> {
  return new Promise((resolve, reject) => {
    const request = http.request(
      url,
      { method: 'PUT', headers: { ...headers, 'content-length': String(bytes.length) } },
      response => {
        const chunks: Buffer[] = [];
        response.on('data', (chunk: Buffer) => chunks.push(chunk));
        response.on('end', () =>
          resolve({
            status: response.statusCode ?? 0,
            body: Buffer.concat(chunks).toString('utf8'),
          })
        );
      }
    );
    // A write error after the answer arrived changes nothing: the promise is settled by then.
    request.on('error', reject);
    request.end(bytes);
  });
}

/**
 * PUT /me/photo for a body over the limit: the server answers 413 and closes the connection while the
 * client still writes the body, so a send may end in a write error (EPIPE, ECONNRESET) instead of the
 * answer, or after it. The answer is read from the raw connection, so a write error after it is
 * ignored; a send that got no answer is sent again, up to three times in all.
 */
export async function sendProfilePhotoRetrying(
  bytes: Buffer,
  options: SendOptions
): Promise<PhotoAttempt> {
  const url = new URL('me/photo', readApiUrl());
  const headers = buildHeaders(options);
  let attempt: PhotoAttempt = {};
  for (let sent = 0; sent < PHOTO_SEND_ATTEMPTS && attempt.status === undefined; sent += 1) {
    try {
      const answer = await sendRawPhoto(url, bytes, headers);
      // Only the attempt that got an answer counts: an earlier write error is forgotten.
      attempt = { status: answer.status, problem: JSON.parse(answer.body) as Problem };
    } catch (error) {
      attempt = { dropped: error instanceof Error ? error.message : String(error) };
    }
  }
  return attempt;
}

/** Phones outside DEF-ACC-10 (`accounts.phonePatterns`): a profile or a booking refuses each at the field `phone`. */
export const INVALID_PHONES = [
  { name: 'phone without the country code', phone: '0501234567' },
  { name: 'phone one digit short', phone: '+38050123456' },
  { name: 'phone one digit long', phone: '+3805012345678' },
  { name: 'phone with letters', phone: '+38050123456a' },
  { name: 'empty phone', phone: '' },
];

/** The code of the newest e-mail-change e-mail the stub mailer wrote to an address; throws when none was sent. */
export async function readEmailChangeCode(api: APIRequestContext, to: string): Promise<string> {
  const [newest] = await listEmailChangeEmails(api, to);
  if (!newest?.code) throw new Error(`no e-mail change code was sent to ${to}`);
  return newest.code;
}

const MAILS_AFTER_RESEND = 2;

/** Waits until a new e-mail-change code has been mailed to the address after the first one, and returns it. */
export async function waitForResentCode(api: APIRequestContext, to: string): Promise<string> {
  await expect
    .poll(async () => (await listEmailChangeEmails(api, to)).length)
    .toBe(MAILS_AFTER_RESEND);
  return readEmailChangeCode(api, to);
}
