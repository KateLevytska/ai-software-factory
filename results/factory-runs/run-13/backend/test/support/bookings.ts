// What the tests of a customer's booking send and read: the body of a booking, the two operations and
// a customer who is signed in with or without a phone.
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import { Role } from '../../src/core/security.ts';
import type { Booking } from '../../src/features/bookings/schemas.ts';
import { bearer, createUser, type CreatedUser } from './app.ts';
import { addDays } from './stays.ts';

/** A phone of DEF-ACC-10 (the product's country). */
export const PHONE = '+380501234567';

type Headers = { authorization: string };

/** A customer with a session; without a `phone` the account has none (BKG-AUTH-001's customer of UC-7). */
export async function createCustomer(
  app: FastifyInstance,
  overrides: { phone?: string } = {}
): Promise<CreatedUser & { headers: Headers }> {
  const user = await createUser(app, { role: Role.Customer, ...overrides });
  if (!user.session) throw new Error('an ACTIVE user with a confirmed e-mail gets a session');
  return { ...user, headers: bearer(user.session) };
}

/** The body of a booking of the room for the stay `days` after today; the overrides break or change a field. */
export function buildBookingBody(
  room: { id: string },
  stay: { from: string; to: string },
  overrides: Record<string, unknown> = {}
): Record<string, unknown> {
  return { roomId: room.id, checkIn: stay.from, checkOut: stay.to, guests: 2, ...overrides };
}

/** The stay from the day `from` to the day `to`, counted from `today`. */
export const buildStayAfter = (
  today: string,
  from: number,
  to: number
): { from: string; to: string } => ({
  from: addDays(today, from),
  to: addDays(today, to),
});

export const postBooking = (
  app: FastifyInstance,
  headers: Headers | undefined,
  body: Record<string, unknown>
): Promise<LightMyRequestResponse> =>
  app.inject({ method: 'POST', url: '/bookings', ...(headers ? { headers } : {}), payload: body });

export const getBooking = (
  app: FastifyInstance,
  headers: Headers | undefined,
  bookingId: string
): Promise<LightMyRequestResponse> =>
  app.inject({ method: 'GET', url: `/bookings/${bookingId}`, ...(headers ? { headers } : {}) });

/** A booking the customer made; a refusal fails the test. */
export async function bookRoomAs(
  app: FastifyInstance,
  headers: Headers,
  body: Record<string, unknown>
): Promise<Booking> {
  const response = await postBooking(app, headers, body);
  if (response.statusCode !== 201) throw new Error(`booking refused: ${response.body}`);
  return response.json<Booking>();
}

/** The customer's list of one tab; the query carries the tab and any other parameter a test sends. */
export const listBookings = (
  app: FastifyInstance,
  headers: Headers | undefined,
  query: Record<string, string | number>
): Promise<LightMyRequestResponse> =>
  app.inject({
    method: 'GET',
    url: '/bookings',
    ...(headers ? { headers } : {}),
    query: Object.fromEntries(Object.entries(query).map(([name, value]) => [name, String(value)])),
  });

/** The change of a booking: the body names the room, the stay and the party. */
export const putBooking = (
  app: FastifyInstance,
  headers: Headers | undefined,
  change: { bookingId: string; body: Record<string, unknown> }
): Promise<LightMyRequestResponse> =>
  app.inject({
    method: 'PUT',
    url: `/bookings/${change.bookingId}`,
    ...(headers ? { headers } : {}),
    payload: change.body,
  });

export const cancelBookingAs = (
  app: FastifyInstance,
  headers: Headers | undefined,
  bookingId: string
): Promise<LightMyRequestResponse> =>
  app.inject({
    method: 'POST',
    url: `/bookings/${bookingId}/cancel`,
    ...(headers ? { headers } : {}),
  });

/** What the form of a change offers. */
export enum ChoiceKind {
  Hotels = 'hotels',
  Rooms = 'rooms',
}

/** What the form of a change offers: `kind` says which; the query carries the rest. */
export const getChoices = (
  app: FastifyInstance,
  headers: Headers | undefined,
  request: { bookingId: string; kind: ChoiceKind; query: Record<string, string | number> }
): Promise<LightMyRequestResponse> =>
  app.inject({
    method: 'GET',
    url: `/bookings/${request.bookingId}/available-${request.kind}`,
    ...(headers ? { headers } : {}),
    query: Object.fromEntries(
      Object.entries(request.query).map(([name, value]) => [name, String(value)])
    ),
  });
