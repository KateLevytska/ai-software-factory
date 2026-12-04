import { randomUUID } from 'node:crypto';
import type { APIRequestContext, APIResponse } from '@playwright/test';
import {
  generateEmail,
  generateStrongPassword,
  joinEmail,
  readTestEmailDomain,
} from './accounts.ts';
import type { Made, Session } from './accounts.ts';
import { hasStatus, HttpStatus } from './http.ts';
import { PRODUCT_CONFIG } from './product.ts';

export interface RegistrationBody {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

export interface SentEmail {
  id: string;
  to: string;
  kind: string;
  subject: string;
  text: string;
  code?: string;
  createdAt: string;
}

interface SentEmailPage {
  items: SentEmail[];
  total: number;
}

export const REGISTRATION_CODE_KIND = 'REGISTRATION_CODE';

const CODE_BASE = 10;

const MINUTE_SECONDS = 60;
const CODE_VALIDITY_MINUTES = 15;

/** How long an e-mail code is valid, in seconds of the product's clock (EmailCode: 15 minutes). */
export const CODE_VALIDITY_SECONDS = CODE_VALIDITY_MINUTES * MINUTE_SECONDS;

export interface PasswordRow {
  name: string;
  build: () => string;
}

/** Passwords that break the strength rule one way each (BKG-AUTH-003), each built fresh. */
export const WEAK_PASSWORDS: PasswordRow[] = [
  { name: 'has no uppercase letter', build: () => generateStrongPassword().toLowerCase() },
  { name: 'has no lowercase letter', build: () => generateStrongPassword().toUpperCase() },
  { name: 'has no digit', build: () => generateStrongPassword().replaceAll(/\d/g, 'x') },
  { name: 'has no special character', build: () => generateStrongPassword().replace('#', 'a') },
  {
    name: `is ${PRODUCT_CONFIG.accounts.password.minLength - 1} characters long`,
    build: () => buildPasswordOfLength(PRODUCT_CONFIG.accounts.password.minLength - 1),
  },
  {
    name: `is ${PRODUCT_CONFIG.accounts.password.maxLength + 1} characters long`,
    build: () => buildPasswordOfLength(PRODUCT_CONFIG.accounts.password.maxLength + 1),
  },
];

/** A valid registration body of a new person with a new e-mail of the test domain; `overrides` change one part. */
export function buildRegistration(overrides: Partial<RegistrationBody> = {}): RegistrationBody {
  return {
    firstName: 'Ivan',
    lastName: 'Petrenko',
    email: generateEmail(),
    password: generateStrongPassword(),
    ...overrides,
  };
}

/** A text (a name, a comment) of exactly `length` letters. */
export function buildTextOfLength(length: number): string {
  return 'a'.repeat(length);
}

/** A password of exactly `length` characters that has every class the rule asks for. */
export function buildPasswordOfLength(length: number): string {
  const classes = 'Aa1#';
  return `${classes}${'b'.repeat(length - classes.length)}`;
}

/** POST /auth/registrations with any body, answered as it is. */
export async function sendRegistration(api: APIRequestContext, data: object): Promise<APIResponse> {
  return api.post('auth/registrations', { data });
}

/** POST /auth/registrations/confirm, answered as it is. */
export async function sendConfirmation(
  api: APIRequestContext,
  email: string,
  code: string
): Promise<APIResponse> {
  return api.post('auth/registrations/confirm', { data: { email, code } });
}

/** POST /auth/registrations/code, answered as it is. */
export async function sendCodeRequest(api: APIRequestContext, email: string): Promise<APIResponse> {
  return api.post('auth/registrations/code', { data: { email } });
}

/** The e-mails of a kind (registration codes unless said) the stub mailer wrote to an address, newest first (GET /test/emails). */
export async function listCodeEmails(
  api: APIRequestContext,
  to: string,
  kind: string = REGISTRATION_CODE_KIND
): Promise<SentEmail[]> {
  const response = await api.get('test/emails', { params: { to } });
  if (!hasStatus(response, HttpStatus.Ok))
    throw new Error(`GET /test/emails answered ${response.status()}: ${await response.text()}`);
  const page = (await response.json()) as SentEmailPage;
  return page.items.filter(item => item.kind === kind);
}

/** The code of the newest e-mail of a kind (registration unless said) sent to an address; throws when none was sent. */
export async function readRegistrationCode(
  api: APIRequestContext,
  to: string,
  kind: string = REGISTRATION_CODE_KIND
): Promise<string> {
  const [newest] = await listCodeEmails(api, to, kind);
  if (!newest?.code) throw new Error(`no ${kind} code was sent to ${to}`);
  return newest.code;
}

/** Registers a new customer, checks it was accepted and returns what was sent. */
export async function registerCustomer(
  api: APIRequestContext,
  overrides: Partial<RegistrationBody> = {}
): Promise<RegistrationBody> {
  const body = buildRegistration(overrides);
  const response = await sendRegistration(api, body);
  if (!hasStatus(response, HttpStatus.Created))
    throw new Error(
      `POST /auth/registrations answered ${response.status()}: ${await response.text()}`
    );
  return body;
}

/** A 6-digit code that differs from the given one. */
export function buildOtherCode(code: string): string {
  const digits = PRODUCT_CONFIG.accounts.confirmationCodeDigits;
  const next = (Number(code) + 1) % CODE_BASE ** digits;
  return String(next).padStart(digits, '0');
}

/** Confirms a registration with its code, checks it was accepted, registers the user for the cleanup. */
export async function confirmRegistration(
  api: APIRequestContext,
  made: Made,
  registration: RegistrationBody
): Promise<Session> {
  const code = await readRegistrationCode(api, registration.email);
  return readConfirmedSession(await sendConfirmation(api, registration.email, code), made);
}

/** An address of the test domain with exactly `length` characters, matching the e-mail pattern. */
export function buildEmailAtLength(length: number): string {
  const domain = `@${readTestEmailDomain()}`;
  const unique = randomUUID().replaceAll('-', '');
  return `${unique}${'a'.repeat(length - domain.length - unique.length)}${domain}`;
}

/** Reads the session of an accepted confirmation (checked 200) and registers its user for the cleanup. */
export async function readConfirmedSession(response: APIResponse, made: Made): Promise<Session> {
  if (!hasStatus(response, HttpStatus.Ok))
    throw new Error(`a confirmation answered ${response.status()}: ${await response.text()}`);
  const session = (await response.json()) as Session;
  made.userIds.push(session.user.id);
  return session;
}

/** Sends `count` confirmations with a code that is not the right one and checks each is a 422. */
export async function failConfirmations(
  api: APIRequestContext,
  target: { email: string; rightCode: string },
  count: number
): Promise<void> {
  for (let attempt = 0; attempt < count; attempt += 1) {
    const response = await sendConfirmation(api, target.email, buildOtherCode(target.rightCode));
    if (!hasStatus(response, HttpStatus.Unprocessable))
      throw new Error(`wrong try ${attempt + 1} of ${count} answered ${response.status()}`);
  }
}

const PERSON_NAME = PRODUCT_CONFIG.accounts.personName;

/** The longest e-mail DEF-ACC-01 accepts. */
export const LONGEST_EMAIL = PRODUCT_CONFIG.accounts.email.maxLength;

/** E-mails every form and operation refuses at the field `email` (BKG-AUTH-002). */
export const MALFORMED_EMAILS = [
  { name: 'lacks the dot of the domain', email: joinEmail('guest', 'hotel') },
  { name: 'lacks the @', email: 'guesthotel.ua' },
  { name: 'lacks the part before the @', email: '@hotel.ua' },
  { name: 'ends with a one-letter domain suffix', email: joinEmail('guest', 'hotel.u') },
  { name: 'has a space', email: 'gu est@hotel.ua' },
  {
    name: `is longer than ${LONGEST_EMAIL} characters`,
    email: buildEmailAtLength(LONGEST_EMAIL + 1),
  },
];

/** Names of a person (DEF-ACC-06) refused at their field, and what they are made of. */
export const INVALID_PERSON_NAMES = [
  { name: 'is empty', build: () => '' },
  {
    name: `is ${PERSON_NAME.minLength - 1} letter long`,
    build: () => buildTextOfLength(PERSON_NAME.minLength - 1),
  },
  {
    name: `is ${PERSON_NAME.maxLength + 1} letters long`,
    build: () => buildTextOfLength(PERSON_NAME.maxLength + 1),
  },
  { name: 'has a digit', build: () => 'Ivan7' },
  { name: 'has a symbol outside the letters and separators', build: () => 'Ivan@' },
];

/** Names of a person (DEF-ACC-06) accepted: both ends of the length and the characters allowed. */
export const VALID_PERSON_NAMES = [
  {
    name: `exactly ${PERSON_NAME.minLength} letters`,
    build: () => buildTextOfLength(PERSON_NAME.minLength),
  },
  {
    name: `exactly ${PERSON_NAME.maxLength} letters`,
    build: () => buildTextOfLength(PERSON_NAME.maxLength),
  },
  { name: 'Cyrillic letters', build: () => 'Іван' },
  { name: 'an apostrophe, a hyphen and a space', build: () => "Anne-Marie O'Neil" },
];
