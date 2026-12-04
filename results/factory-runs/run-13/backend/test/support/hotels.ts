// What the tests of the admin's hotels send and read: a valid save, and the calls of the API.
import { randomUUID } from 'node:crypto';
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import { MAX_HOTELS_PER_RECEPTIONIST } from '../../src/core/staff-limits.ts';
import type { AdminHotel } from '../../src/features/admin-hotels/schemas.ts';
import { openTestDb, insertHotel } from './db.ts';

type Admin = { authorization: string };

/** A Google Maps link of a place, with the point it names. */
export const PLACE_LINK = 'https://www.google.com/maps/place/Lviv/@49.8397,24.0297,15z';
export const PLACE_POINT = { latitude: 49.8397, longitude: 24.0297 };

/** The body of a valid save with a name of its own; the overrides break or change a field. */
export function buildHotelSave(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    name: `QA Hotel ${randomUUID()}`,
    city: 'Lviv',
    country: 'Ukraine',
    stars: 4,
    description: 'A quiet hotel in the old town.',
    amenities: ['wifi', 'pool'],
    timeZone: 'Europe/Kiev',
    checkInTime: '14:00',
    mapLink: PLACE_LINK,
    receptionistIds: [],
    photoIds: [],
    ...overrides,
  };
}

export const postHotel = (
  app: FastifyInstance,
  admin: Admin,
  body: Record<string, unknown>
): Promise<LightMyRequestResponse> =>
  app.inject({ method: 'POST', url: '/admin/hotels', headers: admin, payload: body });

export const putHotel = (
  app: FastifyInstance,
  admin: Admin,
  save: { hotelId: string; body: Record<string, unknown> }
): Promise<LightMyRequestResponse> =>
  app.inject({
    method: 'PUT',
    url: `/admin/hotels/${save.hotelId}`,
    headers: admin,
    payload: save.body,
  });

export const getHotel = (
  app: FastifyInstance,
  admin: Admin,
  hotelId: string
): Promise<LightMyRequestResponse> =>
  app.inject({ method: 'GET', url: `/admin/hotels/${hotelId}`, headers: admin });

/** A list of the admin (`/admin/hotels`, `/admin/receptionists`) with the query a test sends: numbers travel as text. */
export const getAdminList = (
  app: FastifyInstance,
  admin: Admin,
  request: { url: string; query: Record<string, string | number> }
): Promise<LightMyRequestResponse> =>
  app.inject({
    method: 'GET',
    url: request.url,
    headers: admin,
    query: Object.fromEntries(
      Object.entries(request.query).map(([name, value]) => [name, String(value)])
    ),
  });

/** A hotel the admin saved; a save that is refused fails the test. */
export async function saveNewHotel(
  app: FastifyInstance,
  admin: Admin,
  overrides: Record<string, unknown> = {}
): Promise<AdminHotel> {
  const response = await postHotel(app, admin, buildHotelSave(overrides));
  if (response.statusCode !== 201) throw new Error(`hotel refused: ${response.body}`);
  return response.json<AdminHotel>();
}

/** Says where a short link leads (`POST /test/map-links`). */
export async function registerMapLink(
  app: FastifyInstance,
  link: string,
  target: string
): Promise<LightMyRequestResponse> {
  return app.inject({ method: 'POST', url: '/test/map-links', payload: { link, target } });
}

/**
 * Assigns the receptionist to as many hotels as one may serve less one: a single hotel more is the
 * last the product's setting (`domain.staff.hotelsPerReceptionist`) allows.
 */
export async function createAllButLastAssignments(userId: string): Promise<void> {
  const db = openTestDb();
  const hotels = await Promise.all(
    Array.from({ length: MAX_HOTELS_PER_RECEPTIONIST - 1 }, () => insertHotel(db))
  );
  if (!hotels.length) return;
  await db
    .insertInto('hotel_receptionists')
    .values(hotels.map(hotel => ({ hotel_id: hotel.id, user_id: userId })))
    .execute();
}
