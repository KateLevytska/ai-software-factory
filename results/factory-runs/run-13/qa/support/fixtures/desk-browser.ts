import { mergeTests } from '@playwright/test';
import { ReceptionPage } from '../../e2e/reception.page.ts';
import { createGuestBooking, type GuestBooking } from '../desk-answers.ts';
import type { StoredStatus } from '../free-rooms.ts';
import { recordApiRequests, type ApiRequest } from '../network.ts';
import { test as browser } from './browser.ts';
import { test as desk } from './desk.ts';

export { expect } from '@playwright/test';

/** The desk of the receptionist, signed in and open, and the booking of a new customer the test put on it. */
export interface OpenDesk {
  desk: ReceptionPage;
  booking: GuestBooking;
}

/**
 * The browser project's fixtures with the front desk's: `frontDesk` (a hotel with one room and the
 * receptionist who serves it) and `otherDesk`, removed with the test's data (QA-DATA-07);
 * `requests`: every request the page sends to the API, recorded from the start of the test;
 * `openDesk(status)`: the receptionist signs in through the page and a booking of a new customer
 * in that state is on their desk.
 */
export const test = mergeTests(browser, desk).extend<{
  requests: ApiRequest[];
  openDesk: (status: StoredStatus) => Promise<OpenDesk>;
}>({
  requests: [
    async ({ page }, use) => {
      await use(recordApiRequests(page));
    },
    { auto: true },
  ],
  openDesk: async ({ page, api, made, frontDesk }, use) => {
    await use(async status => {
      const booking = await createGuestBooking({ api, made }, frontDesk, { status });
      const receptionPage = new ReceptionPage(page);
      await receptionPage.signInAndOpen(frontDesk.user);
      return { desk: receptionPage, booking };
    });
  },
});
