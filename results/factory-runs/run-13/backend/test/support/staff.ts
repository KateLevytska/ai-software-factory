// What the tests of the staff share (UC-21): the invitation a test sends, the list it reads, and
// an invited person who has accepted.
import { randomUUID } from 'node:crypto';
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import { Role } from '../../src/core/security.ts';
import type { StaffMember } from '../../src/features/admin-staff/schemas.ts';
import { readLatestCode } from './app.ts';
import { saveNewHotel } from './hotels.ts';

type Admin = { authorization: string };

/** The e-mail of an invitation: unique, so a test lists and counts only its own. */
export const createInvitedEmail = (): string => `qa-invited-${randomUUID()}@qa.example.com`;

/** The password a test invites with and the person sets: it satisfies DEF-ACC-02. */
export const INVITED_PASSWORD = 'Brand#New2027';

export const postInvitation = (
  app: FastifyInstance,
  admin: Admin,
  body: Record<string, unknown>
): Promise<LightMyRequestResponse> =>
  app.inject({ method: 'POST', url: '/admin/staff', headers: admin, payload: body });

/** The staff list with the query a test sends: numbers travel as text, a list is repeated. */
export const getStaff = (
  app: FastifyInstance,
  admin: Admin,
  query: Record<string, string | number | boolean | string[]> = {}
): Promise<LightMyRequestResponse> =>
  app.inject({ method: 'GET', url: '/admin/staff', headers: admin, query: toQuery(query) });

function toQuery(query: Record<string, string | number | boolean | string[]>) {
  return Object.fromEntries(
    Object.entries(query).map(([name, value]) => [
      name,
      Array.isArray(value) ? value : String(value),
    ])
  );
}

/** A receptionist invited to a hotel of the test's own. */
export async function createInvitedReceptionist(
  app: FastifyInstance,
  admin: Admin,
  overrides: Record<string, unknown> = {}
): Promise<StaffMember & { hotelId: string }> {
  const hotel = await saveNewHotel(app, admin);
  const body = {
    email: createInvitedEmail(),
    role: Role.Receptionist,
    hotelIds: [hotel.id],
    ...overrides,
  };
  const response = await postInvitation(app, admin, body);
  if (response.statusCode !== 201) throw new Error(`invitation refused: ${response.body}`);
  return { ...response.json<StaffMember>(), hotelId: hotel.id };
}

/** What the invited person sends to accept: the code that was mailed to them and a name and password. */
export async function buildAcceptance(
  app: FastifyInstance,
  email: string,
  overrides: Record<string, unknown> = {}
): Promise<Record<string, unknown>> {
  return {
    email,
    code: await readLatestCode(app, email),
    firstName: 'Olena',
    lastName: 'Kovalenko',
    password: INVITED_PASSWORD,
    ...overrides,
  };
}

export const postAcceptance = (
  app: FastifyInstance,
  body: Record<string, unknown>
): Promise<LightMyRequestResponse> =>
  app.inject({ method: 'POST', url: '/auth/invitations/accept', payload: body });
