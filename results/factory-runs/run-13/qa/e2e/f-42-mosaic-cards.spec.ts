import { mergeTests, type Page } from '@playwright/test';
import type { Made } from '../support/accounts.ts';
import { expect, test as browser } from '../support/fixtures/browser.ts';
import { test as rooms } from '../support/fixtures/rooms.ts';
import { buildLetterToken, type Caller } from '../support/hotels.ts';
import { readEdges } from '../support/layout.ts';
import { createHotelWithBookings } from '../support/popular.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { ALL_VIEWPORTS, setViewport, Viewport } from '../support/viewports.ts';
import { HomePage } from './home.page.ts';

const test = mergeTests(browser, rooms);

/** A card may differ from its cell by the rounding of the browser's layout, no more. */
const ROUNDING_PX = 1;
const CARD_COUNT = PRODUCT_CONFIG.domain.pages.popularHotels;
const CARD_PLACES = Array.from({ length: CARD_COUNT }, (_unused, index) => index);

/** More bookings in the last 30 days than any other spec gives a hotel (6), so the test's hotels take every place. */
const RANKING_BOOKINGS = 8;
/** A short name, so a card's own text is far narrower than any cell: only a card that stretches fills it. */
const SHORT_NAME_LETTERS = 4;

/** The cards that end each row at 1280 px (the 2nd of 7 columns, the 4th of 5): they reach the mosaic's right edge. */
const RIGHT_COLUMN_PLACES = [1, 3];

interface MosaicVisit {
  page: Page;
  admin: Caller;
  made: Made;
  width: number;
}

/** Hotels with short names and the most bookings, so that the popular list is the test's own, and the home page open at the width. */
async function openMosaic(visit: MosaicVisit): Promise<HomePage> {
  const names: string[] = [];
  for (let count = 0; count < CARD_COUNT; count++) {
    const name = `QA ${buildLetterToken().slice(0, SHORT_NAME_LETTERS)}`;
    names.push(name);
    await createHotelWithBookings(visit.admin, visit.made, {
      count: RANKING_BOOKINGS,
      hotel: { name },
    });
  }
  await setViewport(visit.page, visit.width);
  const home = new HomePage(visit.page);
  await home.open();
  await expect(home.cards).toHaveCount(CARD_COUNT);
  for (const place of CARD_PLACES)
    await expect(home.locateCard(place)).toContainText(new RegExp(names.join('|')));
  return home;
}

for (const place of RIGHT_COLUMN_PLACES) {
  test(`F-42 AC-1: popular hotel ${place + 1} reaches the mosaic's right edge at ${Viewport.Desktop} px @BKG-HOME-001`, async ({
    page,
    admin,
    made,
  }) => {
    const home = await openMosaic({ page, admin, made, width: Viewport.Desktop });

    const card = await readEdges(home.locateCard(place));
    const mosaic = await readEdges(home.mosaic);
    expect(Math.abs(mosaic.right - card.right)).toBeLessThanOrEqual(ROUNDING_PX);
  });
}

for (const width of ALL_VIEWPORTS) {
  for (const place of CARD_PLACES) {
    test(`F-42 AC-1: popular hotel ${place + 1} fills its cell of the mosaic at ${width} px @BKG-HOME-001`, async ({
      page,
      admin,
      made,
    }) => {
      const home = await openMosaic({ page, admin, made, width });

      const card = await readEdges(home.locateCard(place));
      const cell = await readEdges(home.locateCell(place));
      expect(Math.abs(card.left - cell.left)).toBeLessThanOrEqual(ROUNDING_PX);
      expect(Math.abs(cell.right - card.right)).toBeLessThanOrEqual(ROUNDING_PX);
    });
  }
}
