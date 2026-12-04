import { createFrontDesk } from '../desk.ts';
import type { NotifiedPair } from '../notification-events.ts';
import { test as base } from './browser.ts';
import { test as bookings } from './bookings.ts';
import { mergeTests } from '@playwright/test';

/**
 * `pair`: a customer with a phone and the front desk of a hotel with one room (its receptionist
 * signed in), the two sides of a notification. Removed with the test's data (QA-DATA-07).
 */
export const test = mergeTests(base, bookings).extend<{ pair: NotifiedPair }>({
  pair: async ({ api, admin, made, customer }, use) => {
    await use({ api, desk: await createFrontDesk(admin, made), customer });
  },
});

export { expect } from '@playwright/test';
