import { mergeTests } from '@playwright/test';
import { createJourney, signInCustomer, type Journey } from '../customer-journey.ts';
import type { TestUser } from '../accounts.ts';
import { test as browser } from './browser.ts';
import { test as rooms } from './rooms.ts';

/**
 * The browser fixtures of the customer's journeys: `journey` is two hotels of one new city with a
 * room each and the stay to book; `customer` is a new customer with a phone, signed in in `page`
 * through the sign-in page. Everything made is removed with the test's data.
 */
export const test = mergeTests(browser, rooms).extend<{
  journey: Journey;
  customer: TestUser & { phone: string };
}>({
  journey: async ({ admin, made }, use) => {
    await use(await createJourney(admin, made));
  },
  customer: async ({ page, api, made }, use) => {
    await use(await signInCustomer(page, { api, made }));
  },
});
