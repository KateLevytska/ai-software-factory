// Fixtures shared by both projects: an API client on API_URL, a customer
// registered through the public API and a room created for one test only
// (QA-BOX-03, QA-BOX-04, QA-DATA-02), deleted for good after the test even when it
// fails (QA-DATA-07). Nothing is imported from the product.
import { randomUUID } from 'node:crypto';
import { test as base, expect, type APIRequestContext } from '@playwright/test';
import { readRequiredEnv } from './env.ts';
import { HttpStatus } from './http-status.ts';

/** Enough of a UUID to tell the rooms of one run apart in the product's lists. */
const SHORT_ID_LENGTH = 8;

export interface Customer {
  readonly id: string;
  readonly headers: { authorization: string };
}

export interface Room {
  readonly roomId: string;
  readonly roomType: string;
  readonly capacity: number;
  readonly pricePerNight: number;
  readonly currency: string;
}

function readApiUrl(): string {
  const url = readRequiredEnv('API_URL');
  return url.endsWith('/') ? url : `${url}/`;
}

/** The ids a test made, deleted for good after it through test support (QA-DATA-07). */
interface MadeData {
  readonly rooms: string[];
}

export const test = base.extend<{
  api: APIRequestContext;
  made: MadeData;
  customer: Customer;
  freeRoom: Room;
  newRoom: (room: { capacity: number; pricePerNight: string }) => Promise<Room>;
}>({
  api: async ({ playwright }, use) => {
    const context = await playwright.request.newContext({ baseURL: readApiUrl() });
    await use(context);
    await context.dispose();
  },
  made: async ({ api }, use) => {
    const made: MadeData = { rooms: [] };
    await use(made);
    if (!made.rooms.length) return;
    const response = await api.post('test/cleanup', { data: made });
    expect(response.status(), 'POST /test/cleanup').toBe(HttpStatus.Ok);
  },
  customer: async ({ api }, use) => {
    const response = await api.post('auth/guest-token', { data: { name: `qa-${randomUUID()}` } });
    expect(response.status()).toBe(HttpStatus.Created);
    const body = (await response.json()) as { customerId: string; token: string };
    await use({ id: body.customerId, headers: { authorization: `Bearer ${body.token}` } });
  },
  newRoom: async ({ api, made }, use) => {
    await use(async room => {
      const response = await api.post('test/rooms', {
        data: { roomType: `QA room ${randomUUID().slice(0, SHORT_ID_LENGTH)}`, ...room },
      });
      expect(response.status(), 'POST /test/rooms (ENABLE_TEST_SUPPORT=1?)').toBe(
        HttpStatus.Created
      );
      const created = (await response.json()) as Room;
      made.rooms.push(created.roomId);
      return created;
    });
  },
  freeRoom: async ({ newRoom }, use) => {
    await use(await newRoom({ capacity: 2, pricePerNight: '120.00' }));
  },
});

export { expect };
