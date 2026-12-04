import { expect, test, type Locator } from '@playwright/test';
import { ChoicesPage } from './choices.page.ts';
import { buildStayFromNextMonth, readBrowserToday, type NextMonthStay } from '../support/dates.ts';
import { readEdges } from '../support/layout.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import {
  ChoiceSection,
  ChoiceState,
  DATE_APPLY,
  DATE_CLEAR,
  DATE_PICK_PROMPT,
  DATE_PREVIOUS_MONTH,
  DATE_SAMPLE_END,
  DATE_SAMPLE_NIGHTS,
  DATE_SAMPLE_START,
  DAY_NAME,
} from '../support/choice-texts.ts';

const LATER_START = 20;
const EARLIER_DAY = 15;
const CHECK_OUT = 18;
const CHECK_OUT_NIGHTS = CHECK_OUT - EARLIER_DAY;
const WEEK_DAYS = 7;
/** The day's number in its accessible name: «Четвер, Грудень 10, 2026» → 10. */
const DAY_NUMBER = /(\d{1,2}), \d{4}$/;
/** Prev, next and Clear come first and Apply after them: ten Tabs reach any day a calendar offers. */
const TABS_TO_REACH_DAY = 10;

/** The summary of a stay: «3 ночі · 10 груд. – 13 груд.»; the words of the month and of the night's plural form are the locale's. */
function buildSummary(nights: number, from: number, to: number): RegExp {
  return new RegExp(`^${nights} \\S+ · ${from} \\S+ – ${to} \\S+$`);
}

test('F-04 AC-3: the panel shows the configured number of months', async ({ page }) => {
  const choices = new ChoicesPage(page);
  await choices.open();
  const panel = choices.locateOpenDatePanel();
  await expect(panel.getByRole('grid')).toHaveCount(PRODUCT_CONFIG.ui.calendarMonths);
  await expect(panel.getByRole('columnheader')).toHaveCount(
    PRODUCT_CONFIG.ui.calendarMonths * WEEK_DAYS
  );
});

test('F-04 AC-3: the panel of a closed field opens with the same number of months', async ({
  page,
}) => {
  const choices = new ChoicesPage(page);
  await choices.open();
  const panel = await choices.openDateField();
  await expect(panel.getByRole('grid')).toHaveCount(PRODUCT_CONFIG.ui.calendarMonths);
});

test('F-04 AC-3: exactly the days before today are struck through and today is not', async ({
  page,
}) => {
  const choices = new ChoicesPage(page);
  await choices.open();
  const today = await readBrowserToday(page, PRODUCT_CONFIG.identity.locale);
  const panel = choices.locateOpenDatePanel();
  await expect(choices.locateMonthTitle(panel)).toHaveText(
    new RegExp(`^\\s*${today.month}\\s*$`, 'i')
  );
  const numbered = panel.getByRole('gridcell').filter({ hasText: /\d/ });
  const pastDays = Array.from({ length: today.day - 1 }, (_, index) => String(index + 1));
  await expect(numbered.and(page.getByRole('gridcell', { disabled: true }))).toHaveText(pastDays);
  await expect(choices.locateDay(panel, today.day)).not.toHaveAttribute('aria-disabled', 'true');
});

test('F-04 AC-3: the range the field holds is drawn with its two ends chosen', async ({ page }) => {
  const choices = new ChoicesPage(page);
  await choices.open();
  const panel = choices.locateOpenDatePanel();
  await expect(choices.locateChosenDays(panel)).toHaveCount(
    DATE_SAMPLE_END - DATE_SAMPLE_START + 1
  );
  await expect(choices.locateSummary(panel)).toHaveText(
    buildSummary(DATE_SAMPLE_NIGHTS, DATE_SAMPLE_START, DATE_SAMPLE_END)
  );
});

test('F-04 AC-3: a first day pressed after a range starts a new stay', async ({ page }) => {
  const choices = new ChoicesPage(page);
  const panel = await choices.openCalendarAtNextMonth();
  await choices.locateDay(panel, LATER_START).click();
  await expect(choices.locateChosenDays(panel)).toHaveCount(1);
  await expect(choices.locateDay(panel, LATER_START)).toHaveAttribute('aria-selected', 'true');
  await expect(choices.locateSummary(panel)).toHaveText(DATE_PICK_PROMPT);
});

test('F-04 AC-3: a later day pressed after the start becomes the check-out', async ({ page }) => {
  const choices = new ChoicesPage(page);
  const panel = await choices.openCalendarAtNextMonth();
  await choices.locateDay(panel, EARLIER_DAY).click();
  await choices.locateDay(panel, CHECK_OUT).click();
  await expect(choices.locateSummary(panel)).toHaveText(
    buildSummary(CHECK_OUT_NIGHTS, EARLIER_DAY, CHECK_OUT)
  );
  await expect(choices.locateDay(panel, EARLIER_DAY)).toHaveAttribute('aria-selected', 'true');
  await expect(choices.locateDay(panel, CHECK_OUT)).toHaveAttribute('aria-selected', 'true');
});

/** Presses the first day of next month, then the day `nights` nights later (the calendar moves on to its month): returns the calendar and the stay. */
async function takeStayOfNights(
  choices: ChoicesPage,
  nights: number
): Promise<{ panel: Locator; stay: NextMonthStay }> {
  const stay = buildStayFromNextMonth(nights);
  const panel = await choices.openCalendarAtNextMonth();
  await choices.locateDay(panel, stay.startDay).click();
  for (let month = 0; month < stay.monthsAfterStart; month++) await choices.showNextMonth(panel);
  await choices.locateDay(panel, stay.endDay).click();
  return { panel, stay };
}

test('F-04 AC-3: a day exactly the longest stay after the start becomes the check-out', async ({
  page,
}) => {
  const maxNights = PRODUCT_CONFIG.domain.stay.maxNights;
  const choices = new ChoicesPage(page);
  const { panel, stay } = await takeStayOfNights(choices, maxNights);
  await expect(choices.locateSummary(panel)).toHaveText(
    buildSummary(maxNights, stay.startDay, stay.endDay)
  );
  await expect(choices.locateDay(panel, stay.endDay)).toHaveAttribute('aria-selected', 'true');
});

test('F-04 AC-3: a day one past the longest stay does not become the check-out', async ({
  page,
}) => {
  const choices = new ChoicesPage(page);
  const { panel, stay } = await takeStayOfNights(choices, PRODUCT_CONFIG.domain.stay.maxNights + 1);
  await expect(choices.locateSummary(panel)).toHaveText(DATE_PICK_PROMPT);
  await expect(choices.locateChosenDays(panel)).toHaveCount(1);
  await expect(choices.locateDay(panel, stay.endDay)).toHaveAttribute('aria-selected', 'true');
});
test('F-04 AC-3: an earlier free day pressed after the start becomes the new start', async ({
  page,
}) => {
  const choices = new ChoicesPage(page);
  const panel = await choices.openCalendarAtNextMonth();
  await choices.locateDay(panel, LATER_START).click();
  await expect(choices.locateDay(panel, LATER_START)).toHaveAttribute('aria-selected', 'true');
  await choices.locateDay(panel, EARLIER_DAY).click();
  await expect(choices.locateDay(panel, EARLIER_DAY)).toHaveAttribute('aria-selected', 'true');
  await expect(choices.locateDay(panel, LATER_START)).not.toHaveAttribute('aria-selected', 'true');
  await expect(choices.locateChosenDays(panel)).toHaveCount(1);
  await expect(choices.locateSummary(panel)).toHaveText(DATE_PICK_PROMPT);
});

test('F-04 AC-3: the new start then takes a later day as the check-out', async ({ page }) => {
  const choices = new ChoicesPage(page);
  const panel = await choices.openCalendarAtNextMonth();
  await choices.locateDay(panel, LATER_START).click();
  await choices.locateDay(panel, EARLIER_DAY).click();
  await choices.locateDay(panel, CHECK_OUT).click();
  await expect(choices.locateSummary(panel)).toHaveText(
    buildSummary(CHECK_OUT_NIGHTS, EARLIER_DAY, CHECK_OUT)
  );
  await expect(choices.locateDay(panel, LATER_START)).not.toHaveAttribute('aria-selected', 'true');
});

test('F-04 AC-3: pressing the chosen start again clears the choice', async ({ page }) => {
  const choices = new ChoicesPage(page);
  const panel = await choices.openCalendarAtNextMonth();
  await choices.locateDay(panel, LATER_START).click();
  await expect(choices.locateChosenDays(panel)).toHaveCount(1);
  await choices.locateDay(panel, LATER_START).click();
  await expect(choices.locateChosenDays(panel)).toHaveCount(0);
  await expect(choices.locateSummary(panel)).toHaveText(DATE_PICK_PROMPT);
});

test('F-04 AC-3: the summary has a line of its own above Clear and Apply', async ({ page }) => {
  const choices = new ChoicesPage(page);
  await choices.open();
  const panel = choices.locateOpenDatePanel();
  const summary = await readEdges(choices.locateSummary(panel));
  const clear = await readEdges(panel.getByRole('button', { name: DATE_CLEAR }));
  const apply = await readEdges(panel.getByRole('button', { name: DATE_APPLY }));
  expect(summary.bottom).toBeLessThanOrEqual(clear.top);
  expect(summary.bottom).toBeLessThanOrEqual(apply.top);
  expect(clear.top).toBe(apply.top);
  expect(clear.right).toBeLessThanOrEqual(apply.left);
});

test('F-04 AC-3: Clear empties the choice and the summary asks for a stay', async ({ page }) => {
  const choices = new ChoicesPage(page);
  await choices.open();
  const panel = choices.locateOpenDatePanel();
  await expect(choices.locateChosenDays(panel)).not.toHaveCount(0);
  await panel.getByRole('button', { name: DATE_CLEAR }).click();
  await expect(choices.locateChosenDays(panel)).toHaveCount(0);
  await expect(choices.locateSummary(panel)).toHaveText(DATE_PICK_PROMPT);
});

test('F-04 AC-2: Enter opens the date range from the keyboard and Escape closes it', async ({
  page,
}) => {
  const choices = new ChoicesPage(page);
  await choices.open();
  const field = choices.locateField(ChoiceSection.DateRange, ChoiceState.Empty);
  await field.focus();
  await expect(choices.locateDatePanels()).toHaveCount(1);
  await choices.sendKeys(['Enter']);
  await expect(choices.locateDatePanels()).toHaveCount(2);
  await choices.sendKeys(['Escape']);
  await expect(choices.locateDatePanels()).toHaveCount(1);
});

test('F-04 AC-2: the keyboard moves through the panel to the month buttons', async ({ page }) => {
  const choices = new ChoicesPage(page);
  await choices.open();
  const field = choices.locateField(ChoiceSection.DateRange, ChoiceState.Empty);
  await field.focus();
  await choices.sendKeys(['Enter']);
  await expect(choices.locateDatePanels()).toHaveCount(2);
  await choices.sendKeys(['Tab']);
  await expect(page.getByRole('button', { name: DATE_PREVIOUS_MONTH }).first()).toBeFocused();
});

test('F-04 AC-2: a day of the calendar takes the keyboard focus, so a stay can be chosen without a mouse', async ({
  page,
}) => {
  const choices = new ChoicesPage(page);
  await choices.open();
  await choices.locateField(ChoiceSection.DateRange, ChoiceState.Empty).focus();
  await choices.sendKeys(['Enter']);
  await expect(choices.locateDatePanels()).toHaveCount(2);
  const panel = choices.locateDatePanels().first();
  // Next month first (Tab to «Попередній місяць», Tab to «Наступний місяць», Enter): none of its days is past.
  const month = choices.locateMonthTitle(panel);
  const before = await month.textContent();
  await choices.sendKeys(['Tab', 'Tab', 'Enter']);
  await expect(month).not.toHaveText(before ?? '');
  const reached = await choices.readDayReachedByTab(TABS_TO_REACH_DAY);
  expect(reached).toMatch(DAY_NAME);
  const start = Number(DAY_NUMBER.exec(reached ?? '')?.[1]);
  const end = start + 1;
  await choices.sendKeys(['Enter', 'ArrowRight', 'Enter']);
  await expect(choices.locateDay(panel, start)).toHaveAttribute('aria-selected', 'true');
  await expect(choices.locateDay(panel, end)).toHaveAttribute('aria-selected', 'true');
  await expect(choices.locateSummary(panel)).toHaveText(buildSummary(1, start, end));
});
