// What the tests of the hotels search and the destinations insert and read. Every test names its own
// city, so the hotels of other tests never reach its list (BE-TEST-05).
import { randomUUID } from 'node:crypto';
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import type { Executor } from '../../src/core/db.ts';
import { StoredBookingStatus } from '../../src/core/db-schema.ts';
import type { HotelCardPage } from '../../src/features/hotels/schemas.ts';
import { buildStay, insertBooking, insertRoom, insertUser } from './db.ts';
import { addDays } from './stays.ts';

/** A city no other test has: the search is narrowed to it. */
export const createCity = (): string => `QA City ${randomUUID()}`;

/** A query of the search: a number travels as text, a repeated parameter as a list. */
export type SearchQuery = Record<string, string | string[]>;

export const searchHotels = (
  app: FastifyInstance,
  query: SearchQuery = {}
): Promise<LightMyRequestResponse> => app.inject({ method: 'GET', url: '/hotels', query });

export const getDestinations = (
  app: FastifyInstance,
  query: SearchQuery = {}
): Promise<LightMyRequestResponse> => app.inject({ method: 'GET', url: '/destinations', query });

/** The page of hotels a search answers with; anything but 200 fails the test. */
export async function readHotelPage(
  app: FastifyInstance,
  query: SearchQuery
): Promise<HotelCardPage> {
  const response = await searchHotels(app, query);
  if (response.statusCode !== 200) throw new Error(`search refused: ${response.body}`);
  return response.json<HotelCardPage>();
}

/** The ids of the hotels of a search, in the order answered. */
export async function listHotelIds(app: FastifyInstance, query: SearchQuery): Promise<string[]> {
  return (await readHotelPage(app, query)).items.map(card => card.id);
}

/** The first day of the stays of a room: each is two nights and the next starts two days after it ends, so none touches another. */
const FIRST_STAY_DAY = '2027-04-01';
const STAY_NIGHTS = 2;
const STAY_GAP_DAYS = 2;

/** A booking of the room by a customer of its own, in the `index`-th of the room's stays, made at the instant given. */
export async function insertBookingOfRoom(
  db: Executor,
  room: Awaited<ReturnType<typeof insertRoom>>,
  values: { index: number; status?: StoredBookingStatus; createdAt?: Date }
): Promise<{ id: string }> {
  const customer = await insertUser(db);
  const checkIn = addDays(FIRST_STAY_DAY, values.index * (STAY_NIGHTS + STAY_GAP_DAYS));
  return insertBooking(
    db,
    { room, customer },
    {
      stay: buildStay(checkIn, addDays(checkIn, STAY_NIGHTS)),
      ...(values.status ? { status: values.status } : {}),
      ...(values.status === StoredBookingStatus.Rejected ? { rejection_reason: 'Full.' } : {}),
      ...(values.createdAt ? { created_at: values.createdAt } : {}),
    }
  );
}
