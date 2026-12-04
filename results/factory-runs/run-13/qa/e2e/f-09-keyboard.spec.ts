import { expect, test } from '@playwright/test';
import { TablesPage } from './tables.page.ts';
import {
  LONG_PAGER_AFTER_NEXT,
  PAGE_NAMES,
  PAGER_NEXT,
  PAGER_PREVIOUS,
  SELECT_ALL_NAME,
  SORT_COLUMNS,
  SortState,
  TAB_STRIP,
  TABLE_PEOPLE,
  TableIndex,
} from '../support/tables-texts.ts';

const [FIRST_TAB, SECOND_TAB, THIRD_TAB] = TAB_STRIP.tabs;
const FIRST_PAGER = 0;
const LAST_PAGER_OF_SAMPLES = 2;
const DRIVEN_TABLE = TableIndex.Default;
const FIRST_PERSON = TABLE_PEOPLE[0].name;

/** Each key of the tab strip: the tab the user stands on (chosen by a click), the key and the tab it moves to. */
const TAB_KEYS = [
  { key: 'ArrowRight', from: FIRST_TAB, to: SECOND_TAB },
  { key: 'ArrowLeft', from: SECOND_TAB, to: FIRST_TAB },
  { key: 'ArrowRight', from: THIRD_TAB, to: FIRST_TAB },
  { key: 'ArrowLeft', from: FIRST_TAB, to: THIRD_TAB },
  { key: 'Home', from: THIRD_TAB, to: FIRST_TAB },
  { key: 'End', from: FIRST_TAB, to: THIRD_TAB },
] as const;

for (const row of TAB_KEYS) {
  test(`F-09 AC-2: ${row.key} on «${row.from}» chooses «${row.to}» and moves the focus to it`, async ({
    page,
  }) => {
    const tables = new TablesPage(page);
    await tables.open();
    await tables.locateTab(TAB_STRIP.index, row.from).click();
    await expect(tables.locateTab(TAB_STRIP.index, row.from)).toHaveAttribute(
      'aria-selected',
      'true'
    );
    await page.keyboard.press(row.key);
    await expect(tables.locateTab(TAB_STRIP.index, row.to)).toHaveAttribute(
      'aria-selected',
      'true'
    );
    await expect(tables.locateTab(TAB_STRIP.index, row.to)).toBeFocused();
    await expect(tables.locateTab(TAB_STRIP.index, row.from)).toHaveAttribute(
      'aria-selected',
      'false'
    );
  });
}

test('F-09 AC-2: only the chosen tab is in the tab order', async ({ page }) => {
  const tables = new TablesPage(page);
  await tables.open();
  await expect(tables.locateTab(TAB_STRIP.index, FIRST_TAB)).toHaveAttribute('tabindex', '0');
  await expect(tables.locateTab(TAB_STRIP.index, SECOND_TAB)).toHaveAttribute('tabindex', '-1');
  await expect(tables.locateTab(TAB_STRIP.index, THIRD_TAB)).toHaveAttribute('tabindex', '-1');
});

test('F-09 AC-2: the panel is named after the chosen tab and follows the key', async ({ page }) => {
  const tables = new TablesPage(page);
  await tables.open();
  await expect(tables.locateTabpanel(TAB_STRIP.index)).toHaveAccessibleName(FIRST_TAB);
  await tables.locateTab(TAB_STRIP.index, FIRST_TAB).focus();
  await page.keyboard.press('ArrowRight');
  await expect(tables.locateTabpanel(TAB_STRIP.index)).toHaveAccessibleName(SECOND_TAB);
});

const PAGE_KEYS = ['Enter', 'Space'] as const;

for (const key of PAGE_KEYS) {
  test(`F-09 AC-2: ${key} on a page button makes it the current page`, async ({ page }) => {
    const tables = new TablesPage(page);
    await tables.open();
    const pager = tables.locatePager(FIRST_PAGER);
    await tables.locateButton(pager, PAGE_NAMES.second).focus();
    await page.keyboard.press(key);
    await expect.poll(() => tables.readCurrentPages(pager)).toEqual([PAGE_NAMES.second]);
  });
}

test('F-09 AC-2: Enter on «Наступна сторінка» moves the current page forward and enables the previous arrow', async ({
  page,
}) => {
  const tables = new TablesPage(page);
  await tables.open();
  const pager = tables.locatePager(FIRST_PAGER);
  await expect(tables.locateButton(pager, PAGER_PREVIOUS)).toBeDisabled();
  await tables.locateButton(pager, PAGER_NEXT).focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => tables.readCurrentPages(pager)).toEqual([PAGE_NAMES.second]);
  await expect(tables.locateButton(pager, PAGER_PREVIOUS)).toBeEnabled();
});

test('F-09 AC-2: Space on «Попередня сторінка» moves the current page back', async ({ page }) => {
  const tables = new TablesPage(page);
  await tables.open();
  const pager = tables.locatePager(FIRST_PAGER);
  await tables.locateButton(pager, PAGE_NAMES.third).click();
  await expect.poll(() => tables.readCurrentPages(pager)).toEqual([PAGE_NAMES.third]);
  await tables.locateButton(pager, PAGER_PREVIOUS).focus();
  await page.keyboard.press('Space');
  await expect.poll(() => tables.readCurrentPages(pager)).toEqual([PAGE_NAMES.second]);
});

test('F-09 AC-2: Enter on «Наступна сторінка» of the long pager moves its window and its current page', async ({
  page,
}) => {
  const tables = new TablesPage(page);
  await tables.open();
  const pager = tables.locatePager(LAST_PAGER_OF_SAMPLES);
  await tables.locateButton(pager, PAGER_NEXT).focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => tables.readCurrentPages(pager)).toEqual([LONG_PAGER_AFTER_NEXT.current]);
  await expect.poll(() => tables.readPageNames(pager)).toEqual([...LONG_PAGER_AFTER_NEXT.pages]);
});

const SORT_KEYS = [
  { key: 'Enter', after: SortState.Descending },
  { key: 'Space', after: SortState.Descending },
] as const;

for (const row of SORT_KEYS) {
  test(`F-09 AC-2: ${row.key} on the sorted «${SORT_COLUMNS.name}» header turns the sort ${row.after}`, async ({
    page,
  }) => {
    const tables = new TablesPage(page);
    await tables.open();
    const table = tables.locateTable(DRIVEN_TABLE);
    await tables.locateSortButton(table, SORT_COLUMNS.name).focus();
    await page.keyboard.press(row.key);
    await expect(tables.locateColumnHeader(table, SORT_COLUMNS.name)).toHaveAttribute(
      'aria-sort',
      row.after
    );
  });
}

test('F-09 AC-2: a second Enter on the header turns the sort ascending again', async ({ page }) => {
  const tables = new TablesPage(page);
  await tables.open();
  const table = tables.locateTable(DRIVEN_TABLE);
  const header = tables.locateColumnHeader(table, SORT_COLUMNS.name);
  await tables.locateSortButton(table, SORT_COLUMNS.name).focus();
  await page.keyboard.press('Enter');
  await expect(header).toHaveAttribute('aria-sort', SortState.Descending);
  await page.keyboard.press('Enter');
  await expect(header).toHaveAttribute('aria-sort', SortState.Ascending);
});

test('F-09 AC-2: Enter on another header sorts by it ascending and the name header is no longer sorted', async ({
  page,
}) => {
  const tables = new TablesPage(page);
  await tables.open();
  const table = tables.locateTable(DRIVEN_TABLE);
  await tables.locateSortButton(table, SORT_COLUMNS.added).focus();
  await page.keyboard.press('Enter');
  await expect(tables.locateColumnHeader(table, SORT_COLUMNS.added)).toHaveAttribute(
    'aria-sort',
    SortState.Ascending
  );
  await expect(tables.locateColumnHeader(table, SORT_COLUMNS.name)).toHaveAttribute(
    'aria-sort',
    SortState.None
  );
});

test('F-09 AC-2: Tab leads from the select-all box to the first sort header', async ({ page }) => {
  const tables = new TablesPage(page);
  await tables.open();
  const table = tables.locateTable(DRIVEN_TABLE);
  await table.getByRole('checkbox', { name: SELECT_ALL_NAME }).focus();
  await page.keyboard.press('Tab');
  await expect(tables.locateSortButton(table, SORT_COLUMNS.name)).toBeFocused();
});

test('F-09 AC-2: Space on a row box chooses that row only', async ({ page }) => {
  const tables = new TablesPage(page);
  await tables.open();
  const table = tables.locateTable(DRIVEN_TABLE);
  await tables.locateRowBox(table, FIRST_PERSON).focus();
  await page.keyboard.press('Space');
  await expect(tables.locateRow(table, FIRST_PERSON)).toHaveAttribute('aria-selected', 'true');
  await expect(table.getByRole('row', { selected: true })).toHaveCount(1);
});

test('F-09 AC-2: Space again on a chosen row box clears the row', async ({ page }) => {
  const tables = new TablesPage(page);
  await tables.open();
  const table = tables.locateTable(DRIVEN_TABLE);
  const box = tables.locateRowBox(table, FIRST_PERSON);
  await box.check();
  await expect(tables.locateRow(table, FIRST_PERSON)).toHaveAttribute('aria-selected', 'true');
  await box.focus();
  await page.keyboard.press('Space');
  await expect(tables.locateRow(table, FIRST_PERSON)).toHaveAttribute('aria-selected', 'false');
});

test('F-09 AC-2: Space on the select-all box chooses every row', async ({ page }) => {
  const tables = new TablesPage(page);
  await tables.open();
  const table = tables.locateTable(DRIVEN_TABLE);
  await table.getByRole('checkbox', { name: SELECT_ALL_NAME }).focus();
  await page.keyboard.press('Space');
  await expect(table.getByRole('row', { selected: true })).toHaveCount(TABLE_PEOPLE.length);
  await expect(table.getByRole('checkbox', { name: SELECT_ALL_NAME })).toBeChecked();
});

test('F-09 AC-2: Space again on the select-all box clears every row', async ({ page }) => {
  const tables = new TablesPage(page);
  await tables.open();
  const table = tables.locateTable(DRIVEN_TABLE);
  const selectAll = table.getByRole('checkbox', { name: SELECT_ALL_NAME });
  await selectAll.focus();
  await page.keyboard.press('Space');
  await expect(table.getByRole('row', { selected: true })).toHaveCount(TABLE_PEOPLE.length);
  await page.keyboard.press('Space');
  await expect(table.getByRole('row', { selected: true })).toHaveCount(0);
  await expect(selectAll).not.toBeChecked();
});
