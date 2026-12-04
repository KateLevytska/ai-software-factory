import { expect } from '@playwright/test';
import { ChoicesPage } from './choices.page.ts';
import { HotelsPage } from './hotels.page.ts';
import { DATE_APPLY, DATE_CLEAR, DATE_PICK_PROMPT } from '../support/choice-texts.ts';
import { readBrowserDayAfter, readBrowserToday } from '../support/dates.ts';
import { readEdges, isUnder } from '../support/layout.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { WIDTH_TOLERANCE_PX } from '../support/dialog-texts.ts';
import { setViewport, Viewport } from '../support/viewports.ts';
import { test } from '../support/fixtures/hotels-list.ts';

const FIRST_PICK = 10;
const EARLIER_PICK = 5;

test('F-04 AC-3: the calendar of the search shows the number of months of the product', async ({
  page,
}) => {
  const list = new HotelsPage(page);
  await list.open();
  const panel = await list.openCalendar();
  await expect(panel.getByRole('grid')).toHaveCount(PRODUCT_CONFIG.ui.calendarMonths);
});

test('F-04 AC-3: only the days before today are struck through in the search', async ({ page }) => {
  const list = new HotelsPage(page);
  const choices = new ChoicesPage(page);
  await list.open();
  const today = await readBrowserToday(page, PRODUCT_CONFIG.identity.locale);
  const panel = await list.openCalendar();
  const numbered = panel.getByRole('gridcell').filter({ hasText: /\d/ });
  const pastDays = Array.from({ length: today.day - 1 }, (_unused, index) => String(index + 1));
  await expect(numbered.and(page.getByRole('gridcell', { disabled: true }))).toHaveText(pastDays);
  await expect(choices.locateDay(panel, today.day)).not.toHaveAttribute('aria-disabled', 'true');
});

test('F-04 AC-3: an earlier free day pressed after a check-in becomes the new check-in', async ({
  page,
}) => {
  const list = new HotelsPage(page);
  const choices = new ChoicesPage(page);
  await list.open();
  const panel = await list.openCalendar();
  await choices.showNextMonth(panel);
  await choices.locateDay(panel, FIRST_PICK).click();
  await choices.locateDay(panel, EARLIER_PICK).click();
  await expect(choices.locateChosenDays(panel)).toHaveText([buildDayPattern(EARLIER_PICK)]);
  await expect(choices.locateSummary(panel)).toHaveText(DATE_PICK_PROMPT);
});

test('F-04 AC-3: pressing the chosen check-in again clears the choice', async ({ page }) => {
  const list = new HotelsPage(page);
  const choices = new ChoicesPage(page);
  await list.open();
  const panel = await list.openCalendar();
  await choices.showNextMonth(panel);
  await choices.locateDay(panel, FIRST_PICK).click();
  await expect(choices.locateChosenDays(panel)).toHaveText([buildDayPattern(FIRST_PICK)]);
  await choices.locateDay(panel, FIRST_PICK).click();
  await expect(choices.locateChosenDays(panel)).toHaveCount(0);
});

test('F-04 AC-3: the summary is above Clear and Apply and the panel is as wide as its field', async ({
  page,
}) => {
  await setViewport(page, Viewport.Desktop);
  const list = new HotelsPage(page);
  const choices = new ChoicesPage(page);
  await list.open();
  const panel = await list.openCalendar();
  await choices.showNextMonth(panel);
  await choices.locateDay(panel, FIRST_PICK).click();
  await choices.locateDay(panel, FIRST_PICK + 2).click();
  const summary = await readEdges(choices.locateSummary(panel));
  await expect(panel.getByRole('button', { name: DATE_APPLY })).toBeEnabled();
  expect(isUnder(summary, await readEdges(panel.getByRole('button', { name: DATE_CLEAR })))).toBe(
    true
  );
  expect(isUnder(summary, await readEdges(panel.getByRole('button', { name: DATE_APPLY })))).toBe(
    true
  );
  const field = await readEdges(list.dates);
  const opened = await readEdges(panel);
  expect(Math.abs(opened.right - opened.left - (field.right - field.left))).toBeLessThanOrEqual(
    WIDTH_TOLERANCE_PX
  );
});

/** A chosen day's cell reads its number (twice: the visible one and the one for assistive technology). */
function buildDayPattern(day: number): RegExp {
  return new RegExp(`^\\s*${day}(\\s+${day})?\\s*$`);
}

const WINDOW_EDGE_ROWS = [
  { name: 'the last day of the booking window is not struck through', ahead: 0, struck: false },
  { name: 'the day after the booking window is struck through', ahead: 1, struck: true },
] as const;

for (const row of WINDOW_EDGE_ROWS) {
  test(`F-04 AC-3: ${row.name}`, async ({ page }) => {
    const list = new HotelsPage(page);
    const choices = new ChoicesPage(page);
    await list.open();
    const edge = await readBrowserDayAfter(page, PRODUCT_CONFIG.domain.stay.windowDays + row.ahead);
    const panel = await list.openCalendar();
    for (let month = 0; month < edge.monthsAhead; month++) await choices.showNextMonth(panel);
    const cell = choices.locateDay(panel, edge.day);
    if (row.struck) await expect(cell).toHaveAttribute('aria-disabled', 'true');
    else await expect(cell).not.toHaveAttribute('aria-disabled', 'true');
  });
}
