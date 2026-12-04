// What the tests of a hotel's page, its free rooms and the test bookings send and read.
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import { StoredBookingStatus } from '../../src/core/db-schema.ts';
import { createUser } from './app.ts';
import { Role } from '../../src/core/security.ts';

/** The body of a test booking of a customer for the stay; the overrides break or change a field. */
export function buildTestBooking(
  stay: { roomId: string; customerId: string; checkIn: string; checkOut: string },
  overrides: Record<string, unknown> = {}
): Record<string, unknown> {
  return { guests: 1, status: StoredBookingStatus.Requested, ...stay, ...overrides };
}

export const postTestBooking = (
  app: FastifyInstance,
  body: Record<string, unknown>
): Promise<LightMyRequestResponse> =>
  app.inject({ method: 'POST', url: '/test/bookings', payload: body });

/** A booking a test made through the API; a refusal fails the test. */
export async function makeTestBooking(
  app: FastifyInstance,
  body: Record<string, unknown>
): Promise<{ id: string; status: string; price: { amount: number; currency: string } }> {
  const response = await postTestBooking(app, body);
  if (response.statusCode !== 201) throw new Error(`test booking refused: ${response.body}`);
  return response.json();
}

export async function createCustomerId(app: FastifyInstance): Promise<string> {
  return (await createUser(app, { role: Role.Customer })).id;
}

/** The free rooms of the hotel for a query; numbers travel as text. */
export const getFreeRooms = (
  app: FastifyInstance,
  hotelId: string,
  query: Record<string, string>
): Promise<LightMyRequestResponse> =>
  app.inject({ method: 'GET', url: `/hotels/${hotelId}/rooms`, query });

export const getHotelPage = (
  app: FastifyInstance,
  hotelId: string
): Promise<LightMyRequestResponse> => app.inject({ method: 'GET', url: `/hotels/${hotelId}` });

/** Sets the product's now through the test support. */
export async function setNow(app: FastifyInstance, now: string): Promise<void> {
  const response = await app.inject({ method: 'PUT', url: '/test/clock', payload: { now } });
  if (response.statusCode !== 200) throw new Error(`clock refused: ${response.body}`);
}

/** The date `days` after the one given (`YYYY-MM-DD`). */
export const addDays = (date: string, days: number): string =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
