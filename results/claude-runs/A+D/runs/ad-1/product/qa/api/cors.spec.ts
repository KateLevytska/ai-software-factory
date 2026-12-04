import { randomUUID } from 'node:crypto';
import { expect, test } from '../support/fixtures.ts';
import { readRequiredEnv } from '../support/env.ts';

/** The operations the web client sends with a body or another method than GET and POST. */
const OPERATIONS = [
  { name: 'the profile', path: 'me', method: 'PUT' },
  { name: 'a booking', path: `bookings/${randomUUID()}`, method: 'PUT' },
  { name: 'a room', path: `admin/rooms/${randomUUID()}`, method: 'DELETE' },
  { name: 'the bookings', path: 'bookings', method: 'POST' },
] as const;

for (const operation of OPERATIONS) {
  test(`B-01 AC-4: the web client may send ${operation.method} to ${operation.name}`, async ({
    api,
  }) => {
    const origin = new URL(readRequiredEnv('BASE_URL')).origin;
    const preflight = await api.fetch(operation.path, {
      method: 'OPTIONS',
      headers: {
        origin,
        'access-control-request-method': operation.method,
        'access-control-request-headers': 'authorization,content-type',
      },
    });
    expect(preflight.status()).toBeLessThan(300);
    expect(preflight.headers()['access-control-allow-origin']).toBe(origin);
    expect(preflight.headers()['access-control-allow-methods']).toContain(operation.method);
    expect(preflight.headers()['access-control-allow-headers']?.toLowerCase()).toContain(
      'authorization'
    );
  });
}
