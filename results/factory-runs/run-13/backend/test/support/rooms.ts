// What the tests of the admin's rooms send and read: a valid save, and the calls of the API.
import { randomUUID } from 'node:crypto';
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import type { AdminRoom } from '../../src/features/admin-rooms/schemas.ts';

type Admin = { authorization: string };

/** The body of a valid save with a name of its own; the overrides break or change a field. */
export function buildRoomSave(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    name: `QA Room ${randomUUID()}`,
    category: 'DOUBLE',
    roomsCount: 2,
    capacity: 3,
    area: 24.5,
    features: ['wifi', 'balcony'],
    description: 'A quiet room over the garden.',
    pricePerNight: 1250.5,
    photoIds: [],
    ...overrides,
  };
}

export const postRoom = (
  app: FastifyInstance,
  admin: Admin,
  save: { hotelId: string; body: Record<string, unknown> }
): Promise<LightMyRequestResponse> =>
  app.inject({
    method: 'POST',
    url: `/admin/hotels/${save.hotelId}/rooms`,
    headers: admin,
    payload: save.body,
  });

export const putRoom = (
  app: FastifyInstance,
  admin: Admin,
  save: { roomId: string; body: Record<string, unknown> }
): Promise<LightMyRequestResponse> =>
  app.inject({
    method: 'PUT',
    url: `/admin/rooms/${save.roomId}`,
    headers: admin,
    payload: save.body,
  });

export const getRoom = (
  app: FastifyInstance,
  admin: Admin,
  roomId: string
): Promise<LightMyRequestResponse> =>
  app.inject({ method: 'GET', url: `/admin/rooms/${roomId}`, headers: admin });

/** A room the admin saved in the hotel; a save that is refused fails the test. */
export async function saveNewRoom(
  app: FastifyInstance,
  admin: Admin,
  save: { hotelId: string; overrides?: Record<string, unknown> }
): Promise<AdminRoom> {
  const response = await postRoom(app, admin, {
    hotelId: save.hotelId,
    body: buildRoomSave(save.overrides),
  });
  if (response.statusCode !== 201) throw new Error(`room refused: ${response.body}`);
  return response.json<AdminRoom>();
}
