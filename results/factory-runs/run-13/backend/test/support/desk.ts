// What the tests of the front desk share (UC-15): a receptionist who serves hotels, the three reads,
// and bookings of customers and visitors in a hotel's room.
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import { insertHotelAssignmentRows } from '../../src/core/hotel-assignments.ts';
import { StoredBookingStatus } from '../../src/core/db-schema.ts';
import { Role } from '../../src/core/security.ts';
import { bearer, createSignedInUser, type CreatedUser } from './app.ts';
import { buildStay, insertBooking, insertRoom, insertUser, openTestDb } from './db.ts';

type Headers = { authorization: string };

/** A receptionist with a session who serves the hotels. */
export async function createReceptionist(
  app: FastifyInstance,
  hotelIds: readonly string[]
): Promise<CreatedUser & { headers: Headers }> {
  const user = await createSignedInUser(app, Role.Receptionist);
  await insertHotelAssignmentRows(
    openTestDb(),
    hotelIds.map(hotelId => ({ hotel_id: hotelId, user_id: user.id }))
  );
  return { ...user, headers: bearer(user.session) };
}

type Query = Record<string, string | number | string[]>;

const toQuery = (query: Query): Record<string, string | string[]> =>
  Object.fromEntries(
    Object.entries(query).map(([name, value]) => [
      name,
      Array.isArray(value) ? value : String(value),
    ])
  );

export const listDeskBookings = (
  app: FastifyInstance,
  headers: Headers | undefined,
  query: Query = {}
): Promise<LightMyRequestResponse> =>
  app.inject({
    method: 'GET',
    url: '/desk/bookings',
    ...(headers ? { headers } : {}),
    query: toQuery(query),
  });

export const getDeskBooking = (
  app: FastifyInstance,
  headers: Headers | undefined,
  bookingId: string
): Promise<LightMyRequestResponse> =>
  app.inject({
    method: 'GET',
    url: `/desk/bookings/${bookingId}`,
    ...(headers ? { headers } : {}),
  });

export const listDeskHotels = (
  app: FastifyInstance,
  headers: Headers | undefined
): Promise<LightMyRequestResponse> =>
  app.inject({ method: 'GET', url: '/desk/hotels', ...(headers ? { headers } : {}) });

/** What a booking of a test is: its stay, its state, and the guest — a customer's account or a visitor. */
interface DeskSeed {
  readonly from: string;
  readonly to: string;
  readonly status?: StoredBookingStatus;
  readonly rejectionReason?: string;
  readonly visitor?: { firstName: string; lastName: string; phone: string };
  readonly customer?: Awaited<ReturnType<typeof insertUser>>;
}

/**
 * A booking in a room of the hotel of its own (so two bookings of a test never overlap), for the
 * customer of the seed or, without one, for a visitor.
 */
export async function seedDeskBooking(hotelId: string, seed: DeskSeed) {
  const db = openTestDb();
  const room = await insertRoom(db, hotelId);
  const customer = seed.customer ?? (await insertUser(db));
  // A rejected booking always has its reason (ck_bookings_rejection).
  const rejectionReason =
    seed.rejectionReason ??
    (seed.status === StoredBookingStatus.Rejected ? 'Declined.' : undefined);
  const visitor = seed.visitor
    ? {
        owner_id: null,
        visitor_first_name: seed.visitor.firstName,
        visitor_last_name: seed.visitor.lastName,
        visitor_phone: seed.visitor.phone,
      }
    : {};
  return insertBooking(
    db,
    { room, customer },
    {
      stay: buildStay(seed.from, seed.to),
      created_by: customer.id,
      ...(seed.status ? { status: seed.status } : {}),
      ...(rejectionReason ? { rejection_reason: rejectionReason } : {}),
      ...visitor,
    }
  );
}

/** The body of a desk booking of the room for the stay, for the customer of the e-mail; the overrides change or break a field. */
export function buildDeskBookingBody(
  room: { id: string },
  stay: { from: string; to: string },
  overrides: Record<string, unknown> = {}
): Record<string, unknown> {
  return { roomId: room.id, checkIn: stay.from, checkOut: stay.to, guests: 2, ...overrides };
}

export const postDeskBooking = (
  app: FastifyInstance,
  headers: Headers | undefined,
  body: Record<string, unknown>
): Promise<LightMyRequestResponse> =>
  app.inject({
    method: 'POST',
    url: '/desk/bookings',
    ...(headers ? { headers } : {}),
    payload: body,
  });

/** The answer of the front desk to a booking: `confirm`, `request-call` or `reject` (the body carries the reason). */
export const postAnswer = (
  app: FastifyInstance,
  headers: Headers | undefined,
  request: { bookingId: string; answer: string; body?: Record<string, unknown> }
): Promise<LightMyRequestResponse> =>
  app.inject({
    method: 'POST',
    url: `/desk/bookings/${request.bookingId}/${request.answer}`,
    ...(headers ? { headers } : {}),
    ...(request.body ? { payload: request.body } : {}),
  });

/** The change of a booking by the front desk: the body names the room, the stay and the party. */
export const putDeskBooking = (
  app: FastifyInstance,
  headers: Headers | undefined,
  change: { bookingId: string; body: Record<string, unknown> }
): Promise<LightMyRequestResponse> =>
  app.inject({
    method: 'PUT',
    url: `/desk/bookings/${change.bookingId}`,
    ...(headers ? { headers } : {}),
    payload: change.body,
  });

export const cancelDeskBookingAs = (
  app: FastifyInstance,
  headers: Headers | undefined,
  bookingId: string
): Promise<LightMyRequestResponse> =>
  app.inject({
    method: 'POST',
    url: `/desk/bookings/${bookingId}/cancel`,
    ...(headers ? { headers } : {}),
  });

/** The rooms of the booking's hotel free for the stay and the party of the query. */
export const getDeskRooms = (
  app: FastifyInstance,
  headers: Headers | undefined,
  request: { bookingId: string; query: Record<string, string | number> }
): Promise<LightMyRequestResponse> =>
  app.inject({
    method: 'GET',
    url: `/desk/bookings/${request.bookingId}/available-rooms`,
    ...(headers ? { headers } : {}),
    query: toQuery(request.query),
  });
