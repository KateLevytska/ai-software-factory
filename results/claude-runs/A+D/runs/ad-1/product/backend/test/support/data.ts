// Data every test makes for itself through the API (BE-TEST-05): accounts, hotels, rooms, bookings.
import { randomUUID } from 'node:crypto';
import type { FastifyInstance, InjectOptions } from 'fastify';
import { expect } from 'vitest';
import { addDays } from '../../src/core/dates.ts';
import { Role } from '../../src/core/security.ts';
import { TODAY } from './app.ts';

export const PASSWORD = 'Hotel#2026';
export const KYIV = 'Europe/Kyiv';

/** A unique e-mail of the test domain. */
export const makeEmail = (): string => `u${randomUUID().slice(0, 12)}@qa.example.com`;

/** A unique name, so a test finds its own rows among those of others. */
export const makeName = (prefix: string): string => `QA ${prefix} ${randomUUID().slice(0, 8)}`;

/** A date `days` after the tests' today. */
export const getDate = (days: number): string => addDays(TODAY, days);

export const buildBearer = (token: string): Record<string, string> => ({
  authorization: `Bearer ${token}`,
});

export interface Account {
  readonly id: string;
  readonly email: string;
  readonly token: string;
}

/** Sends a request and expects its status; answers the JSON body. */
export async function call<Body = Record<string, unknown>>(
  app: FastifyInstance,
  request: InjectOptions & { token?: string; expected?: number }
): Promise<Body> {
  const { token, expected, headers, ...rest } = request;
  const response = await app.inject({
    ...rest,
    headers: { ...headers, ...(token ? buildBearer(token) : {}) },
  });
  if (expected !== undefined) expect(response.statusCode, response.body).toBe(expected);
  return (response.body ? response.json() : {}) as Body;
}

export async function signIn(
  app: FastifyInstance,
  email: string,
  password = PASSWORD
): Promise<Account> {
  const session = await call<{ accessToken: string; user: { id: string } }>(app, {
    method: 'POST',
    url: '/auth/login',
    payload: { email, password },
    expected: 200,
  });
  return { id: session.user.id, email, token: session.accessToken };
}

/** A customer registered through the API, with a phone so they can book. */
export async function registerCustomer(app: FastifyInstance): Promise<Account> {
  const email = makeEmail();
  const session = await call<{ accessToken: string; user: { id: string } }>(app, {
    method: 'POST',
    url: '/auth/register',
    payload: {
      firstName: 'Олена',
      lastName: 'Тест',
      email,
      password: PASSWORD,
      confirmPassword: PASSWORD,
    },
    expected: 201,
  });
  await call(app, {
    method: 'PUT',
    url: '/me',
    token: session.accessToken,
    payload: { firstName: 'Олена', lastName: 'Тест', phone: '+380501234567' },
    expected: 200,
  });
  return { id: session.user.id, email, token: session.accessToken };
}

/** A member of staff made by test support, signed in. */
export async function createStaff(
  app: FastifyInstance,
  role: Role,
  hotelId?: string
): Promise<Account> {
  const email = makeEmail();
  await call(app, {
    method: 'POST',
    url: '/test/users',
    payload: { email, password: PASSWORD, role, firstName: 'Ірина', lastName: 'Штат', hotelId },
    expected: 201,
  });
  return signIn(app, email);
}

export interface HotelOptions {
  readonly name?: string;
  readonly city?: string;
  readonly amenities?: string[];
  readonly timeZone?: string;
  readonly receptionistIds?: string[];
  readonly photos?: string[];
  readonly mapLink?: string | null;
}

export async function createHotel(
  app: FastifyInstance,
  admin: Account,
  options: HotelOptions = {}
): Promise<{ id: string }> {
  return call<{ id: string }>(app, {
    method: 'POST',
    url: '/admin/hotels',
    token: admin.token,
    payload: {
      name: options.name ?? makeName('Hotel'),
      city: options.city ?? makeName('City'),
      country: 'Україна',
      stars: 4,
      description: 'Тестовий готель.',
      amenities: options.amenities ?? ['wifi', 'breakfast'],
      timeZone: options.timeZone ?? KYIV,
      checkInTime: '14:00',
      mapLink: options.mapLink ?? null,
      receptionistIds: options.receptionistIds ?? [],
      photos: options.photos ?? [],
    },
    expected: 201,
  });
}

export interface RoomOptions {
  readonly name?: string;
  readonly category?: string;
  readonly capacity?: number;
  readonly rooms?: number;
  readonly price?: string;
}

export async function createRoom(
  app: FastifyInstance,
  admin: Account,
  options: RoomOptions & { hotelId: string }
): Promise<{ id: string }> {
  const { hotelId } = options;
  return call<{ id: string }>(app, {
    method: 'POST',
    url: `/admin/hotels/${hotelId}/rooms`,
    token: admin.token,
    payload: {
      name: options.name ?? makeName('Room'),
      category: options.category ?? 'Стандарт',
      rooms: options.rooms ?? 1,
      capacity: options.capacity ?? 2,
      size: 25,
      features: ['wifi', 'tv'],
      description: 'Тихий номер.',
      pricePerNight: options.price ?? '1200.00',
      photos: [],
    },
    expected: 201,
  });
}

/** An admin, a hotel with one room and a receptionist of it. */
export async function createHotelWithRoom(
  app: FastifyInstance,
  options: HotelOptions & RoomOptions = {}
): Promise<{ admin: Account; hotelId: string; roomId: string; receptionist: Account }> {
  const admin = await createStaff(app, Role.Admin);
  const hotel = await createHotel(app, admin, options);
  const room = await createRoom(app, admin, { ...options, hotelId: hotel.id });
  const receptionist = await createStaff(app, Role.Receptionist, hotel.id);
  return { admin, hotelId: hotel.id, roomId: room.id, receptionist };
}

export async function book(
  app: FastifyInstance,
  customer: Account,
  stay: { roomId: string; checkIn: string; checkOut: string; guests?: number }
): Promise<{ id: string; status: string }> {
  return call<{ id: string; status: string }>(app, {
    method: 'POST',
    url: '/bookings',
    token: customer.token,
    payload: { guests: 2, ...stay },
    expected: 201,
  });
}

/** Delivers the pending booking events now, as the worker would (BKG-EVT-001). */
export async function flushEvents(app: FastifyInstance): Promise<void> {
  await call(app, { method: 'POST', url: '/test/outbox', expected: 200 });
}
