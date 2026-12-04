// The suites' fixtures: an API client on API_URL, what a test made removed after it, users of
// every role and a hotel with a room — the same in the API and the browser suites.
import { test as base, expect, type APIRequestContext } from '@playwright/test';
import {
  createReceptionist,
  createUser,
  registerCustomer,
  Role,
  type TestAccount,
} from './accounts.ts';
import { createBooking, type TestBooking } from './bookings.ts';
import { createHotel, createRoom, type TestHotel, type TestRoom } from './catalog.ts';
import { removeMade, startMade, type Made } from './cleanup.ts';
import { buildStay } from './dates.ts';
import { readRequiredEnv } from './env.ts';

const addSlash = (url: string): string => (url.endsWith('/') ? url : `${url}/`);

/** The API's address, from the environment only (QA-BOX-03). */
export function readApiUrl(): string {
  return addSlash(readRequiredEnv('API_URL'));
}

interface Fixtures {
  /** The product's API on API_URL, also in a browser test. */
  readonly api: APIRequestContext;
  /** What the test made: removed after it, also when it fails (QA-DATA-07). */
  readonly made: Made;
  /** An admin made for the test. */
  readonly admin: TestAccount;
  /** A customer registered through the public registration. */
  readonly customer: TestAccount;
  /** A hotel of its own city. */
  readonly hotel: TestHotel;
  /** A free room for two of that hotel. */
  readonly room: TestRoom;
  /** A receptionist of that hotel. */
  readonly receptionist: TestAccount;
  /** The customer's booking of that room, waiting for the hotel. */
  readonly awaiting: TestBooking;
}

export const test = base.extend<Fixtures>({
  api: async ({ playwright }, use) => {
    const api = await playwright.request.newContext({ baseURL: readApiUrl() });
    await use(api);
    await api.dispose();
  },
  made: async ({ api }, use) => {
    const made = startMade();
    try {
      await use(made);
    } finally {
      await removeMade(api, made);
    }
  },
  admin: async ({ api, made }, use) => {
    await use(await createUser(api, made, { role: Role.Admin }));
  },
  customer: async ({ api, made }, use) => {
    await use(await registerCustomer(api, made));
  },
  hotel: async ({ api, made, admin }, use) => {
    await use(await createHotel(api, made, { admin }));
  },
  room: async ({ api, admin, hotel }, use) => {
    await use(await createRoom(api, { admin, hotelId: hotel.id }));
  },
  receptionist: async ({ api, made, hotel }, use) => {
    await use(await createReceptionist(api, made, hotel.id));
  },
  awaiting: async ({ api, customer, room }, use) => {
    const stay = buildStay({ fromToday: 15, nights: 2 });
    await use(await createBooking(api, customer, { roomId: room.id, stay }));
  },
});

export { expect };
