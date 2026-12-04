// What the tests of the admin's reports share (UC-22): the two requests, a receptionist of a hotel, and
// an action of a receptionist on a booking at a given instant.
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import type { Kysely } from 'kysely';
import {
  StoredBookingStatus,
  type BookingEventType,
  type Database,
} from '../../src/core/db-schema.ts';
import { Role } from '../../src/core/security.ts';
import { insertBooking, insertEvent, insertScene, insertUser } from './db.ts';

type Scene = Awaited<ReturnType<typeof insertScene>>;
type Query = { from: string; to: string; hotelId?: string };

enum ReportKind {
  Staff = 'staff',
  Hotels = 'hotels',
}

const askReport = (
  app: FastifyInstance,
  kind: ReportKind,
  request: { headers: Record<string, string>; query: Query }
): Promise<LightMyRequestResponse> =>
  app.inject({ method: 'GET', url: `/admin/reports/${kind}`, ...request });

/** The staff report, asked as the admin's page asks it (no headers: no session). */
export const getStaffReport = (
  app: FastifyInstance,
  headers: Record<string, string>,
  query: Query
) => askReport(app, ReportKind.Staff, { headers, query });

/** The hotels report, asked as the admin's page asks it. */
export const getHotelsReport = (
  app: FastifyInstance,
  headers: Record<string, string>,
  query: Query
) => askReport(app, ReportKind.Hotels, { headers, query });

/** A receptionist assigned to the hotel. */
export async function insertReceptionistOf(
  db: Kysely<Database>,
  hotelId: string,
  overrides: Parameters<typeof insertUser>[1] = {}
) {
  const receptionist = await insertUser(db, { role: Role.Receptionist, ...overrides });
  await db
    .insertInto('hotel_receptionists')
    .values({ hotel_id: hotelId, user_id: receptionist.id })
    .execute();
  return receptionist;
}

/** The action `type` of `actorId` on a new booking of the scene, at the instant. */
export async function insertAction(
  db: Kysely<Database>,
  scene: Scene,
  action: { type: BookingEventType; actorId: string; at: string; stay?: string }
) {
  const stay = action.stay ?? '[2027-06-01,2027-06-02)';
  const booking = await insertBooking(db, scene, { stay, status: StoredBookingStatus.Cancelled });
  return insertEvent(db, scene, {
    booking_id: booking.id,
    stay,
    type: action.type,
    actor_id: action.actorId,
    occurred_at: new Date(action.at),
  });
}
