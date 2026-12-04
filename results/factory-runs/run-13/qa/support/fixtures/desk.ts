import { createFrontDesk, type BrowserDesk } from '../desk.ts';
import { test as base } from './bookings.ts';

/**
 * `frontDesk`: a hotel with one room and the receptionist who serves it (signed in);
 * `otherDesk`: the same for another hotel, whose bookings the first receptionist must never see.
 * Both are removed with the test's data (QA-DATA-07).
 */
export const test = base.extend<{ frontDesk: BrowserDesk; otherDesk: BrowserDesk }>({
  frontDesk: async ({ admin, made }, use) => {
    await use(await createFrontDesk(admin, made));
  },
  otherDesk: async ({ admin, made }, use) => {
    await use(await createFrontDesk(admin, made));
  },
});
