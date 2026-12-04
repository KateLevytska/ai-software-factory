import { expect, test, type Page } from '@playwright/test';
import { TablesPage } from './tables.page.ts';
import { readLayoutWidths, readSizes } from '../support/layout.ts';
import { TableIndex } from '../support/tables-texts.ts';
import { setViewport, Viewport } from '../support/viewports.ts';

const WIDE_TABLES = [
  { variant: 'default', index: TableIndex.Default },
  { variant: 'selected', index: TableIndex.Selected },
  { variant: 'archive', index: TableIndex.Archive },
] as const;

/** How far the page scrolls sideways; the gallery's menu drawers slide in at load, so the width is read until it settles. */
async function readSidewaysScroll(page: Page): Promise<number> {
  const widths = await readLayoutWidths(page);
  return widths.scrollWidth - widths.innerWidth;
}

test('F-09 AC-3: at 375 px the gallery page does not scroll sideways', async ({ page }) => {
  await setViewport(page, Viewport.Mobile);
  const tables = new TablesPage(page);
  await tables.open();
  await expect(tables.tables).toHaveCount(WIDE_TABLES.length);
  await expect.poll(() => readSidewaysScroll(page)).toBeLessThanOrEqual(0);
});

for (const row of WIDE_TABLES) {
  test(`F-09 AC-3: at 375 px the ${row.variant} table is wider than the screen and still the page does not scroll`, async ({
    page,
  }) => {
    await setViewport(page, Viewport.Mobile);
    const tables = new TablesPage(page);
    await tables.open();
    const [size] = await readSizes(tables.locateTable(row.index));
    expect(size?.width).toBeGreaterThan(Viewport.Mobile);
    await expect.poll(() => readSidewaysScroll(page)).toBeLessThanOrEqual(0);
  });
}

test('F-09 AC-3: at 375 px the loading sample is not wider than the screen', async ({ page }) => {
  await setViewport(page, Viewport.Mobile);
  const tables = new TablesPage(page);
  await tables.open();
  const [size] = await readSizes(tables.loadingStatus);
  expect(size?.width).toBeLessThanOrEqual(Viewport.Mobile);
});
