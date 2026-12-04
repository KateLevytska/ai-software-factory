import { mergeTests, type Page } from '@playwright/test';
import { expect, test as browser } from '../support/fixtures/browser.ts';
import { test as hotels } from '../support/fixtures/hotels.ts';
import { buildLongestName } from '../support/admin-hotels.ts';
import { buildHotelPrefix, createHotel, type HotelDesk } from '../support/hotels.ts';
import { readLayoutWidths } from '../support/layout.ts';
import { ALL_VIEWPORTS, setViewport } from '../support/viewports.ts';
import type { APIRequestContext } from '@playwright/test';
import { AccountRole, type Made } from '../support/accounts.ts';
import { AdminHotelsPage } from './admin-hotels.page.ts';

const test = mergeTests(browser, hotels);

enum HotelsPageState {
  Rows = 'the hotels',
  Question = 'the question before a deletion',
  Empty = 'the empty list',
  Error = 'the failed request',
}

interface StateVisit {
  page: Page;
  api: APIRequestContext;
  made: Made;
  desk: HotelDesk;
}

/** Brings the page into the state; the hotel has the longest name a hotel may have. */
async function openHotelsPageState(visit: StateVisit, state: HotelsPageState): Promise<void> {
  const admin = new AdminHotelsPage(visit.page);
  const hotel = await createHotel(visit.api, visit.desk, {
    name: buildLongestName(buildHotelPrefix()),
  });
  const query = state === HotelsPageState.Empty ? buildHotelPrefix() : hotel.name;
  await admin.showOnly(query);
  if (state === HotelsPageState.Error) await admin.failNextListRequest();
  await admin.openAs(visit, AccountRole.Admin);
  await waitForState(admin, state, hotel.name);
}

/** Waits until the state is what the page shows. */
async function waitForState(
  admin: AdminHotelsPage,
  state: HotelsPageState,
  name: string
): Promise<void> {
  if (state === HotelsPageState.Empty) await expect(admin.emptyTitle).toBeVisible();
  else if (state === HotelsPageState.Error) await expect(admin.errorState).toBeVisible();
  else await expect(admin.locateRow(name)).toBeVisible();
  if (state === HotelsPageState.Question) await admin.askToRemove(name);
}

for (const width of ALL_VIEWPORTS) {
  for (const state of Object.values(HotelsPageState)) {
    test(`F-33 AC-4: ${state} does not scroll sideways at ${width} px`, async ({
      page,
      api,
      made,
      desk,
    }) => {
      await setViewport(page, width);
      await openHotelsPageState({ page, api, made, desk }, state);

      const widths = await readLayoutWidths(page);
      expect(widths.innerWidth).toBe(width);
      expect(widths.scrollWidth).toBeLessThanOrEqual(widths.innerWidth);
    });
  }
}
