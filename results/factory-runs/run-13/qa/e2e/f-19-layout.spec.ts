import { expect } from '@playwright/test';
import { HotelsPage } from './hotels.page.ts';
import { ACTION_BOTTOM_GAP_MAX_PX } from '../support/card-texts.ts';
import { readFormattedStayFromNextMonth } from '../support/dates.ts';
import { test } from '../support/fixtures/hotels-list.ts';
import { buildCityName } from '../support/hotels-list.ts';
import { HOTELS_TEXT, SEARCH_NIGHTS } from '../support/hotels-list-texts.ts';
import {
  isBeside,
  readEdges,
  readGapBelow,
  readLayoutWidths,
  readOwnWidth,
  readSizes,
} from '../support/layout.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { ALL_VIEWPORTS, setViewport, Viewport } from '../support/viewports.ts';

const ROW_HEIGHT_TOLERANCE_PX = 1;

for (const width of ALL_VIEWPORTS) {
  test(`F-19 AC-7: the list of hotels does not scroll sideways at ${width} px`, async ({
    page,
    catalog,
  }) => {
    await setViewport(page, width);
    await new HotelsPage(page).openCity(catalog.city, catalog.inOrder.length);
    const widths = await readLayoutWidths(page);
    expect(widths.scrollWidth).toBeLessThanOrEqual(widths.innerWidth);
  });

  test(`F-19 AC-7: the empty result does not scroll sideways at ${width} px`, async ({ page }) => {
    await setViewport(page, width);
    const list = new HotelsPage(page);
    await list.openCity(buildCityName(), 0);
    await expect(list.empty).toBeVisible();
    const widths = await readLayoutWidths(page);
    expect(widths.scrollWidth).toBeLessThanOrEqual(widths.innerWidth);
  });

  test(`F-08 AC-2: the cards of the list do not overflow at ${width} px`, async ({
    page,
    catalog,
  }) => {
    await setViewport(page, width);
    const list = new HotelsPage(page);
    await list.openCity(catalog.city, catalog.inOrder.length);
    for (const hotel of catalog.inOrder) {
      const card = list.locateCard(hotel.name);
      const own = await readOwnWidth(card);
      expect(own.scrollWidth).toBeLessThanOrEqual(own.clientWidth);
      expect((await readEdges(card)).right).toBeLessThanOrEqual(width);
    }
  });

  test(`F-08 AC-2: each card keeps «${HOTELS_TEXT.view}» at its bottom at ${width} px`, async ({
    page,
    catalog,
  }) => {
    await setViewport(page, width);
    const list = new HotelsPage(page);
    await list.openCity(catalog.city, catalog.inOrder.length);
    for (const hotel of catalog.inOrder) {
      const card = list.locateCard(hotel.name);
      const action = card.getByRole('link', { name: HOTELS_TEXT.view });
      const readGap = async (): Promise<number> => readGapBelow(action, card);
      await expect.poll(readGap, { message: hotel.name }).toBeGreaterThanOrEqual(0);
      await expect
        .poll(readGap, { message: hotel.name })
        .toBeLessThanOrEqual(ACTION_BOTTOM_GAP_MAX_PX);
    }
  });
}

test('F-08 AC-2: the cards of one row have one height at 1280 px', async ({ page, catalog }) => {
  await setViewport(page, Viewport.Desktop);
  const list = new HotelsPage(page);
  await list.openCity(catalog.city, catalog.inOrder.length);
  const { alpha, bravo, charlie, delta } = catalog;
  const readCardEdges = async (hotel: { name: string }) => readEdges(list.locateCard(hotel.name));
  expect(isBeside(await readCardEdges(alpha), await readCardEdges(bravo))).toBe(true);
  expect(isBeside(await readCardEdges(charlie), await readCardEdges(delta))).toBe(true);
  const readHeightDifference = async (first: number): Promise<number> => {
    const heights = (await readSizes(list.cards)).map(size => size.height);
    return Math.abs((heights[first] ?? 0) - (heights[first + 1] ?? 1));
  };
  await expect
    .poll(async () => readHeightDifference(0))
    .toBeLessThanOrEqual(ROW_HEIGHT_TOLERANCE_PX);
  await expect
    .poll(async () => readHeightDifference(2))
    .toBeLessThanOrEqual(ROW_HEIGHT_TOLERANCE_PX);
});

test('F-01 AC-4: the page is in the language of the product', async ({ page, catalog }) => {
  const list = new HotelsPage(page);
  await list.openCity(catalog.city, catalog.inOrder.length);
  await expect(page.locator('html')).toHaveAttribute('lang', PRODUCT_CONFIG.identity.locale);
  await expect(list.found).toContainText(/Знайдено\s5\sготелів/);
});

test('F-01 AC-4: the dates of the search are written in the format of the product', async ({
  page,
}) => {
  const list = new HotelsPage(page);
  await list.open();
  await list.chooseStayNextMonth(SEARCH_NIGHTS);
  const expected = await readFormattedStayFromNextMonth(page, {
    locale: PRODUCT_CONFIG.identity.locale,
    nights: SEARCH_NIGHTS,
  });
  await expect(list.dates).toHaveValue(expected);
});
