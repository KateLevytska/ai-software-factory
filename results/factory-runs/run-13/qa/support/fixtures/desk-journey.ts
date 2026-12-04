import type { Page } from '@playwright/test';
import { createDeskCustomer, openSignedInPage, type DeskCustomer } from '../desk-journey.ts';
import { test as reception } from './reception.ts';

/**
 * The fixtures of the front desk's journeys, on top of `frontDesk` (a hotel with one room and its
 * receptionist, signed in in `page`): `guest` is a customer with a phone and a last name of their
 * own; `customerPage` is a browser of its own, signed in as `guest`; `strangerPage` is one signed in
 * as the receptionist of `otherDesk`, another hotel. Everything made is removed with the test's data.
 */
export const test = reception.extend<{
  guest: DeskCustomer;
  customerPage: Page;
  strangerPage: Page;
}>({
  guest: async ({ api, made }, use) => {
    await use(await createDeskCustomer(api, made));
  },
  customerPage: async ({ browser, guest }, use) => {
    const { page, context } = await openSignedInPage(browser, guest.session);
    await use(page);
    await context.close();
  },
  strangerPage: async ({ browser, otherDesk }, use) => {
    const { page, context } = await openSignedInPage(browser, otherDesk.session);
    await use(page);
    await context.close();
  },
});

export { expect } from '@playwright/test';
