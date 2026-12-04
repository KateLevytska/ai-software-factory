import { expect, test, type Locator } from '@playwright/test';
import { ChoicesPage } from './choices.page.ts';
import { isOverlapping, readEdges, readLayoutWidths } from '../support/layout.ts';
import {
  ChoiceSection,
  ChoiceState,
  DATE_NEXT_MONTH,
  DATE_PICK_PROMPT,
  MULTISELECT_OPTIONS,
  SELECT_OPTIONS,
} from '../support/choice-texts.ts';
import { ALL_VIEWPORTS, Viewport, setViewport } from '../support/viewports.ts';

const PANEL_FIELDS = [
  { section: ChoiceSection.Select, option: SELECT_OPTIONS[1] ?? '' },
  { section: ChoiceSection.Multiselect, option: MULTISELECT_OPTIONS[1] ?? '' },
];
/** Tall enough for the page not to scroll, so a panel opens below its field and over the cell under it. */
const TALL_VIEWPORT_HEIGHT_PX = 3400;
/** What shows the click reached the option: a select closes and the field holds it; a multiselect keeps its list open with the option chosen. */
async function expectOptionChosen(
  choices: ChoicesPage,
  list: Locator,
  row: (typeof PANEL_FIELDS)[number]
): Promise<void> {
  if (row.section === ChoiceSection.Select) {
    await expect(choices.locateField(row.section, ChoiceState.Empty)).toHaveText(row.option);
    return;
  }
  await expect(list.getByRole('option', { name: row.option })).toHaveAttribute(
    'aria-selected',
    'true'
  );
}
const DAY_TO_PRESS = 20;
/** Rounding of a browser's layout: a panel one pixel wider is the same width. */
const PIXEL_TOLERANCE = 1;

/** The cell painted after the empty field's that the open list covers: the `open` cell below at 1280 px, the `filled` cell under at 375 px. */
function pickCellUnderList(width: Viewport): ChoiceState {
  return width === Viewport.Desktop ? ChoiceState.Open : ChoiceState.Filled;
}

for (const width of ALL_VIEWPORTS) {
  for (const row of PANEL_FIELDS) {
    test(`F-04 AC-4: the list of ${row.section} lies above the cell under it and takes a click at ${width} px`, async ({
      page,
    }) => {
      await setViewport(page, width, TALL_VIEWPORT_HEIGHT_PX);
      const choices = new ChoicesPage(page);
      await choices.open();
      const list = await choices.openList(row.section);
      const option = list.getByRole('option', { name: row.option });
      await expect(option).toBeVisible();
      const under = choices.locateFieldFace(row.section, pickCellUnderList(width));
      expect(isOverlapping(await readEdges(option), await readEdges(under))).toBe(true);
      await option.click();
      await expectOptionChosen(choices, list, row);
    });
  }

  test(`F-04 AC-4: a day of the calendar takes a click at ${width} px`, async ({ page }) => {
    await setViewport(page, width);
    const choices = new ChoicesPage(page);
    await choices.open();
    const panel = await choices.openDateField();
    await choices.showNextMonth(panel);
    await choices.locateDay(panel, DAY_TO_PRESS).click();
    await expect(choices.locateDay(panel, DAY_TO_PRESS)).toHaveAttribute('aria-selected', 'true');
    await expect(choices.locateSummary(panel)).toHaveText(DATE_PICK_PROMPT);
  });
}

test(`F-04 AC-4: the calendar of the date range lies above the cell under it and its month button takes a click at ${Viewport.Desktop} px`, async ({
  page,
}) => {
  await setViewport(page, Viewport.Desktop, TALL_VIEWPORT_HEIGHT_PX);
  const choices = new ChoicesPage(page);
  await choices.open();
  const panel = await choices.openDateField();
  const next = panel.getByRole('button', { name: DATE_NEXT_MONTH });
  await expect(next).toBeVisible();
  const under = choices.locateStateHeading(ChoiceSection.DateRange, ChoiceState.Open);
  expect(isOverlapping(await readEdges(next), await readEdges(under))).toBe(true);
  const month = choices.locateMonthTitle(panel);
  const before = await month.textContent();
  await next.click();
  await expect(month).not.toHaveText(before ?? '');
});

for (const row of PANEL_FIELDS) {
  test(`F-04 AC-4: the list of ${row.section} is not wider than its container at ${Viewport.Mobile} px`, async ({
    page,
  }) => {
    await setViewport(page, Viewport.Mobile);
    const choices = new ChoicesPage(page);
    await choices.open();
    const list = await choices.openList(row.section);
    await expect(list.getByRole('option').first()).toBeVisible();
    const container = await readEdges(choices.locateStateHeading(row.section, ChoiceState.Empty));
    const edges = await readEdges(list);
    expect(edges.right - edges.left).toBeLessThanOrEqual(
      container.right - container.left + PIXEL_TOLERANCE
    );
    expect(edges.left).toBeGreaterThanOrEqual(0);
    expect(edges.right).toBeLessThanOrEqual(Viewport.Mobile);
  });
}

test(`F-04 AC-4: the calendar of the date range is not wider than its container at ${Viewport.Mobile} px`, async ({
  page,
}) => {
  await setViewport(page, Viewport.Mobile);
  const choices = new ChoicesPage(page);
  await choices.open();
  const panel = await choices.openDateField();
  await expect(choices.locateSummary(panel)).toBeVisible();
  const container = await readEdges(
    choices.locateStateHeading(ChoiceSection.DateRange, ChoiceState.Empty)
  );
  const edges = await readEdges(panel);
  expect(edges.right - edges.left).toBeLessThanOrEqual(
    container.right - container.left + PIXEL_TOLERANCE
  );
  expect(edges.left).toBeGreaterThanOrEqual(0);
  expect(edges.right).toBeLessThanOrEqual(Viewport.Mobile);
});

for (const section of Object.values(ChoiceSection)) {
  test(`F-04 AC-4: the gallery of ${section} does not scroll sideways at ${Viewport.Mobile} px`, async ({
    page,
  }) => {
    await setViewport(page, Viewport.Mobile);
    const choices = new ChoicesPage(page);
    await choices.open();
    await expect(choices.locateSection(section)).toBeVisible();
    await expect
      .poll(async () => {
        const widths = await readLayoutWidths(page);
        return widths.scrollWidth - widths.innerWidth;
      })
      .toBeLessThanOrEqual(0);
  });
}
