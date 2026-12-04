import { expect, type Locator } from '@playwright/test';
import { readDayOfDate, readMonthName } from './dates.ts';
import { PRODUCT_CONFIG } from './product.ts';
import { RECEPTION_TEXT } from './reception-texts.ts';

const MONTHS_TO_SEARCH = 14;

/**
 * Chooses a stay in the open calendar `panel` of a date-range field: its first day, then its last,
 * then «Застосувати» (which stays disabled until both days are chosen), and waits until it closes.
 */
export async function pickStayInCalendar(panel: Locator, from: string, to: string): Promise<void> {
  await pickCalendarDay(panel, from);
  await pickCalendarDay(panel, to);
  const apply = panel.getByRole('button', { name: RECEPTION_TEXT.apply });
  await expect(apply).toBeEnabled();
  await apply.click();
  await expect(panel).toBeHidden();
}

/** Chooses one day of the open calendar, paging to its month first. */
export async function pickCalendarDay(panel: Locator, date: string): Promise<void> {
  const cell = await locateCalendarDay(panel, date);
  await cell.click({ force: true });
}

/** The day of the open calendar for the date, found by its month, day and year (the days of the neighbouring months that fill a week's row are other cells), after paging to its month. */
export async function locateCalendarDay(panel: Locator, date: string): Promise<Locator> {
  const { day, year } = readDayOfDate(date);
  const month = readMonthName(date, PRODUCT_CONFIG.identity.locale);
  const cell = panel.getByRole('gridcell', { name: new RegExp(`${month} ${day}, ${year}$`, 'i') });
  if ((await cell.count()) === 0) await showMonthOf(panel, date);
  return cell;
}

/** Pages the calendar forward until its header names the month and the year of the date. The header stays while the days are drawn again after a click, so a count of days would race with it. */
async function showMonthOf(panel: Locator, date: string): Promise<void> {
  const { year } = readDayOfDate(date);
  await expect(panel.getByRole('grid')).toBeVisible();
  const month = panel.getByRole('button', {
    name: new RegExp(`^${readMonthName(date, PRODUCT_CONFIG.identity.locale)}$`, 'i'),
  });
  const shownYear = panel.getByRole('button', { name: String(year), exact: true });
  const shownMonth = panel.getByRole('button', { disabled: true, name: /^\p{L}+$/u }).first();
  for (let step = 0; step < MONTHS_TO_SEARCH; step += 1) {
    if ((await month.isVisible()) && (await shownYear.isVisible())) return;
    const before = (await shownMonth.textContent()) ?? '';
    await panel.getByRole('button', { name: RECEPTION_TEXT.nextMonth }).click();
    await expect(shownMonth).not.toHaveText(before);
  }
}
