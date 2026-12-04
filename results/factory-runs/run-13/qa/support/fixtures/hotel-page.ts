import { mergeTests } from '@playwright/test';
import { createShowcase, type Showcase } from '../hotel-page.ts';
import { test as bookings } from './bookings.ts';
import { test as browser } from './browser.ts';

/**
 * The browser's fixtures with the bookings' (`admin`, `customer`, `stayRoom`) and `showcase`: a
 * hotel with three photos, two amenities, a suite and two doubles, removed with the test's data
 * (QA-DATA-07).
 */
export const test = mergeTests(browser, bookings).extend<{ showcase: Showcase }>({
  showcase: async ({ admin, made }, use) => {
    await use(await createShowcase({ admin, made }));
  },
});

export { expect } from './browser.ts';
