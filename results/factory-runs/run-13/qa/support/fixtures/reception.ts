import { mergeTests } from '@playwright/test';
import { ReceptionPage } from '../../e2e/reception.page.ts';
import { createBrowserSession } from '../browser-session.ts';
import { buildStay } from '../dates.ts';
import { createFrontDesk, createStayOfNewCustomer } from '../desk.ts';
import {
  RECEPTION_NEAR_DAY,
  RECEPTION_STAY_NIGHTS,
  buildConfirmedStay,
} from '../reception-data.ts';
import { test as browser } from './browser.ts';
import { test as desk } from './desk.ts';

/** A receptionist's page in a hotel of a zone of the test's choice, with one stay of a new customer in it. */
export interface ZonedReception {
  reception: ReceptionPage;
  /** The stay's first and last day as the hotel's calendar counts them. */
  checkIn: string;
  checkOut: string;
  /** The last name of the stay's customer: what finds its card. */
  lastName: string;
}

/**
 * The browser fixtures with the front desk's: `reception` is the page of `/reception` with the
 * browser signed in as the receptionist of `frontDesk` (a hotel with one room);
 * `openZonedReception(timeZone)` makes another hotel in that zone with a stay of
 * `RECEPTION_STAY_NIGHTS` nights and signs the browser in as its receptionist.
 */
export const test = mergeTests(browser, desk).extend<{
  reception: ReceptionPage;
  openZonedReception: (timeZone: string) => Promise<ZonedReception>;
}>({
  reception: async ({ page, frontDesk }, use) => {
    await createBrowserSession(page, frontDesk.session);
    await use(new ReceptionPage(page));
  },
  openZonedReception: async ({ page, api, made, admin }, use) => {
    await use(async timeZone => {
      const zonedDesk = await createFrontDesk(admin, made, { timeZone });
      const stay = { ...buildConfirmedStay(RECEPTION_NEAR_DAY), nights: RECEPTION_STAY_NIGHTS };
      const customer = await createStayOfNewCustomer({ api, made }, zonedDesk, stay);
      const { checkIn, checkOut } = buildStay({
        timeZone,
        fromToday: stay.fromToday,
        nights: stay.nights,
      });
      await createBrowserSession(page, zonedDesk.session);
      return { reception: new ReceptionPage(page), checkIn, checkOut, lastName: customer.lastName };
    });
  },
});

export { expect } from '@playwright/test';
