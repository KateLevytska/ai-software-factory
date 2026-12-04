import { expect, test } from '@playwright/test';
import { CardsPage } from './cards.page.ts';
import { ACTION_BOTTOM_GAP_MAX_PX, CARD_ACTIONS } from '../support/card-texts.ts';
import { readEdges, readGapBelow, readLayoutWidths, readOwnWidth } from '../support/layout.ts';
import { ALL_VIEWPORTS, setViewport } from '../support/viewports.ts';

for (const width of ALL_VIEWPORTS) {
  test(`F-08 AC-2: the gallery of cards has no sideways scroll at ${width} px`, async ({
    page,
  }) => {
    await setViewport(page, width);
    await new CardsPage(page).open();
    // the page is still loading right after its heading shows: judge the settled page
    await expect
      .poll(async () => {
        const widths = await readLayoutWidths(page);
        return widths.scrollWidth - widths.innerWidth;
      })
      .toBeLessThanOrEqual(0);
  });

  for (const row of CARD_ACTIONS) {
    test(`F-08 AC-2: the ${row.sample} does not overflow at ${width} px`, async ({ page }) => {
      await setViewport(page, width);
      const cards = new CardsPage(page);
      await cards.open();
      const card = cards.locateCard(row.section, row.index);
      await expect(card).toBeVisible();
      const own = await readOwnWidth(card);
      expect(own.scrollWidth).toBeLessThanOrEqual(own.clientWidth);
      expect((await readEdges(card)).right).toBeLessThanOrEqual(width);
    });
  }

  for (const row of CARD_ACTIONS) {
    test(`F-08 AC-2: the ${row.sample} keeps «${row.name}» at its bottom at ${width} px`, async ({
      page,
    }) => {
      await setViewport(page, width);
      const cards = new CardsPage(page);
      await cards.open();
      const card = cards.locateCard(row.section, row.index);
      const action = cards.locateAction(card, row);
      await expect(action).toBeVisible();
      const gap = await readGapBelow(action, card);
      expect(gap).toBeGreaterThanOrEqual(0);
      expect(gap).toBeLessThanOrEqual(ACTION_BOTTOM_GAP_MAX_PX);
    });
  }
}
