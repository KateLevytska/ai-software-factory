import { mergeTests } from '@playwright/test';
import { createCatalog, createCityHotels, type Catalog, type ListedHotel } from '../hotels-list.ts';
import { PRODUCT_CONFIG } from '../product.ts';
import { test as browser } from './browser.ts';
import { test as rooms } from './rooms.ts';

/** Hotels more than a page holds, in one city. */
export interface BigCity {
  city: string;
  hotels: ListedHotel[];
}

const HOTELS_BEYOND_A_PAGE = 2;

/**
 * The browser project's fixtures with the hotels of the list: `catalog` (five hotels of one new
 * city), `bigCity` (a page and two more hotels of another). Their data is removed with the test's.
 */
export const test = mergeTests(browser, rooms).extend<{ catalog: Catalog; bigCity: BigCity }>({
  catalog: async ({ admin, made }, use) => {
    await use(await createCatalog(admin, made));
  },
  bigCity: async ({ admin, made }, use) => {
    const count = PRODUCT_CONFIG.domain.pages.hotels + HOTELS_BEYOND_A_PAGE;
    await use(await createCityHotels(admin, made, count));
  },
});
