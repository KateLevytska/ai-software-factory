// Test helpers: the real app on the test database with a fixed clock, and data
// created through the API so every test owns its rows (BE-TEST-05, BE-TEST-06).
import { onTestFinished } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../../src/app.ts';
import { createFixedClock } from '../../src/core/clock.ts';
import { loadConfig, testDatabaseUrl } from '../../src/core/config.ts';
import { createDb } from '../../src/core/db.ts';

/** "Today" of every test unless it sets its own: stays below are relative to it. */
export const TODAY = '2027-03-01';

export async function testApp(options: { today?: string } = {}): Promise<FastifyInstance> {
  const base = loadConfig({
    ...process.env,
    DATABASE_URL: testDatabaseUrl(),
    TOKEN_SECRET: 'test-secret',
  });
  const config = {
    ...base,
    enableTestSupport: true,
    logLevel: 'silent',
    maxAdvanceDays: 365,
    maxNights: 30,
  };
  const db = createDb(config.databaseUrl);
  const app = await buildApp({ config, db, clock: createFixedClock(options.today ?? TODAY) });
  onTestFinished(async () => {
    await app.close();
    await db.destroy();
  });
  return app;
}

export async function freeRoom(
  app: FastifyInstance,
  room: { capacity?: number; pricePerNight?: string } = {}
): Promise<string> {
  const response = await app.inject({
    method: 'POST',
    url: '/test/rooms',
    payload: {
      roomType: 'Test room',
      capacity: room.capacity ?? 2,
      pricePerNight: room.pricePerNight ?? '120.00',
    },
  });
  if (response.statusCode !== 201) throw new Error(`room not created: ${response.body}`);
  return response.json<{ roomId: string }>().roomId;
}

export async function buildBearer(app: FastifyInstance): Promise<{ authorization: string }> {
  const response = await app.inject({
    method: 'POST',
    url: '/auth/guest-token',
    payload: { name: 'test customer' },
  });
  return { authorization: `Bearer ${response.json<{ token: string }>().token}` };
}

/** A booking request for two guests; a test that needs another party spreads its own `guests`. */
export function buildStay(roomId: string, checkIn: string, checkOut: string) {
  return { roomId, checkIn, checkOut, guests: 2 };
}
