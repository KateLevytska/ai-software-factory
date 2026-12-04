import { expect, test } from '@playwright/test';
import { TablesPage } from './tables.page.ts';
import {
  ARCHIVE_PEOPLE,
  LOADING_LABEL,
  PAGER_NEXT,
  PAGER_PREVIOUS,
  PAGER_VARIANTS,
  SELECT_ALL_NAME,
  SELECTED_SAMPLE_PEOPLE,
  SORT_COLUMNS,
  SortState,
  TAB_VARIANTS,
  TABLE_COLUMNS,
  TABLE_PEOPLE,
  TABLE_SECTIONS,
  TABLE_VARIANTS,
  TableIndex,
} from '../support/tables-texts.ts';
import { GallerySection } from '../support/design-system-texts.ts';

const DEFAULT_TABLE = TableIndex.Default;
const SELECTED_TABLE = TableIndex.Selected;
const ARCHIVE_TABLE = TableIndex.Archive;
const EXPECTED_TABLES = TableIndex.Archive + 1;

const SORT_SAMPLES = [
  { column: SORT_COLUMNS.name, state: SortState.Ascending },
  { column: SORT_COLUMNS.added, state: SortState.None },
  { column: SORT_COLUMNS.lastSignIn, state: SortState.None },
] as const;

const TABLES_WITH_PAGER = [
  { variant: TABLE_VARIANTS[0], index: DEFAULT_TABLE },
  { variant: TABLE_VARIANTS[1], index: SELECTED_TABLE },
  { variant: TABLE_VARIANTS[2], index: ARCHIVE_TABLE },
] as const;

for (const section of TABLE_SECTIONS) {
  test(`F-09 AC-1: /design-system shows the ${section} section`, async ({ page }) => {
    const tables = new TablesPage(page);
    await tables.open();
    await expect(
      tables.gallery.locateSection(section).getByRole('heading', { level: 2, name: section })
    ).toBeVisible();
  });
}

for (const row of TAB_VARIANTS) {
  test(`F-09 AC-1: ht-tabs is drawn in its ${row.variant} variant`, async ({ page }) => {
    const tables = new TablesPage(page);
    await tables.open();
    await expect(tables.gallery.locateStateHeading(GallerySection.Tabs, row.variant)).toHaveCount(
      1
    );
  });
}

TAB_VARIANTS.forEach((row, index) => {
  test(`F-09 AC-1: the ${row.variant} tab strip is named «${row.listName}» and lists its tabs`, async ({
    page,
  }) => {
    const tables = new TablesPage(page);
    await tables.open();
    const strip = tables.locateTablist(index);
    await expect(strip).toHaveAccessibleName(row.listName);
    await expect(strip.getByRole('tab')).toHaveText([...row.tabs]);
  });

  test(`F-09 AC-1: only «${row.chosen}» is chosen in the ${row.variant} tab strip`, async ({
    page,
  }) => {
    const tables = new TablesPage(page);
    await tables.open();
    await expect(tables.locateTablist(index).getByRole('tab', { selected: true })).toHaveText([
      row.chosen,
    ]);
  });
});

test('F-09 AC-1: the gallery draws one tab strip per variant', async ({ page }) => {
  const tables = new TablesPage(page);
  await tables.open();
  await expect(tables.tablists).toHaveCount(TAB_VARIANTS.length);
});

for (const row of PAGER_VARIANTS) {
  test(`F-09 AC-1: ht-pager is drawn in its «${row.variant}» variant`, async ({ page }) => {
    const tables = new TablesPage(page);
    await tables.open();
    await expect(tables.gallery.locateStateHeading(GallerySection.Pager, row.variant)).toHaveCount(
      1
    );
  });
}

PAGER_VARIANTS.forEach((row, index) => {
  test(`F-09 AC-1: the «${row.variant}» pager lists its pages`, async ({ page }) => {
    const tables = new TablesPage(page);
    await tables.open();
    await expect
      .poll(() => tables.readPageNames(tables.locatePager(index)))
      .toEqual([...row.pages]);
  });

  test(`F-09 AC-1: the «${row.variant}» pager marks ${row.current} as the only current page`, async ({
    page,
  }) => {
    const tables = new TablesPage(page);
    await tables.open();
    await expect
      .poll(() => tables.readCurrentPages(tables.locatePager(index)))
      .toEqual([row.current]);
  });

  test(`F-09 AC-1: the current page of the «${row.variant}» pager shows its number`, async ({
    page,
  }) => {
    const tables = new TablesPage(page);
    await tables.open();
    await expect(tables.locateButton(tables.locatePager(index), row.current)).toHaveText(
      row.current.replace('Сторінка ', '')
    );
  });

  test(`F-09 AC-1: the «${row.variant}» pager ${row.disabled ? `disables «${row.disabled}»` : 'disables no arrow'}`, async ({
    page,
  }) => {
    const tables = new TablesPage(page);
    await tables.open();
    const pager = tables.locatePager(index);
    for (const arrow of [PAGER_PREVIOUS, PAGER_NEXT]) {
      const button = tables.locateButton(pager, arrow);
      await (arrow === row.disabled ? expect(button).toBeDisabled() : expect(button).toBeEnabled());
    }
  });
});

for (const variant of TABLE_VARIANTS) {
  test(`F-09 AC-1: ht-data-table is drawn in its ${variant} variant`, async ({ page }) => {
    const tables = new TablesPage(page);
    await tables.open();
    await expect(tables.gallery.locateStateHeading(GallerySection.DataTable, variant)).toHaveCount(
      1
    );
  });
}

test('F-09 AC-1: the gallery draws three tables: the loading sample has none', async ({ page }) => {
  const tables = new TablesPage(page);
  await tables.open();
  await expect(tables.tables).toHaveCount(EXPECTED_TABLES);
});

test('F-09 AC-1: the default table has the select-all box and the seven columns', async ({
  page,
}) => {
  const tables = new TablesPage(page);
  await tables.open();
  await expect(tables.locateTable(DEFAULT_TABLE).getByRole('columnheader')).toHaveText([
    SELECT_ALL_NAME,
    ...TABLE_COLUMNS,
  ]);
});

for (const person of TABLE_PEOPLE) {
  test(`F-09 AC-1: the default table lists ${person.name} with the e-mail ${person.email}`, async ({
    page,
  }) => {
    const tables = new TablesPage(page);
    await tables.open();
    const row = tables.locateRow(tables.locateTable(DEFAULT_TABLE), person.name);
    await expect(row.getByRole('cell', { name: person.cellText, exact: true })).toHaveCount(1);
    await expect(row.getByRole('cell', { name: person.email, exact: true })).toHaveCount(1);
  });
}

for (const sample of SORT_SAMPLES) {
  test(`F-09 AC-1: the «${sample.column}» header of the default table is sortable, sort ${sample.state}`, async ({
    page,
  }) => {
    const tables = new TablesPage(page);
    await tables.open();
    await expect(
      tables.locateColumnHeader(tables.locateTable(DEFAULT_TABLE), sample.column)
    ).toHaveAttribute('aria-sort', sample.state);
  });
}

test('F-09 AC-1: the e-mail column is not sortable', async ({ page }) => {
  const tables = new TablesPage(page);
  await tables.open();
  await expect(
    tables
      .locateTable(DEFAULT_TABLE)
      .getByRole('columnheader', { name: TABLE_COLUMNS[1], exact: true })
  ).not.toHaveAttribute('aria-sort', /./);
});

test('F-09 AC-1: the default table has no row chosen', async ({ page }) => {
  const tables = new TablesPage(page);
  await tables.open();
  await expect(tables.locateTable(DEFAULT_TABLE).getByRole('row', { selected: true })).toHaveCount(
    0
  );
});

for (const person of SELECTED_SAMPLE_PEOPLE) {
  test(`F-09 AC-1: the selected table has the row of ${person} chosen`, async ({ page }) => {
    const tables = new TablesPage(page);
    await tables.open();
    const table = tables.locateTable(SELECTED_TABLE);
    await expect(tables.locateRow(table, person)).toHaveAttribute('aria-selected', 'true');
    await expect(tables.locateRowBox(table, person)).toBeChecked();
  });
}

test('F-09 AC-1: the selected table has only those two rows chosen', async ({ page }) => {
  const tables = new TablesPage(page);
  await tables.open();
  await expect(tables.locateTable(SELECTED_TABLE).getByRole('row', { selected: true })).toHaveCount(
    SELECTED_SAMPLE_PEOPLE.length
  );
});

test('F-09 AC-1: the archive table has no checkboxes', async ({ page }) => {
  const tables = new TablesPage(page);
  await tables.open();
  await expect(tables.locateTable(ARCHIVE_TABLE).getByRole('checkbox')).toHaveCount(0);
});

for (const person of ARCHIVE_PEOPLE) {
  test(`F-09 AC-1: the archive table lists ${person}`, async ({ page }) => {
    const tables = new TablesPage(page);
    await tables.open();
    await expect(
      tables.locateTable(ARCHIVE_TABLE).getByRole('cell', { name: person, exact: true })
    ).toHaveCount(1);
  });
}

test('F-09 AC-1: the archive table has the seven columns and no select-all box', async ({
  page,
}) => {
  const tables = new TablesPage(page);
  await tables.open();
  await expect(tables.locateTable(ARCHIVE_TABLE).getByRole('columnheader')).toHaveText([
    ...TABLE_COLUMNS,
  ]);
});

for (const row of TABLES_WITH_PAGER) {
  test(`F-09 AC-1: the ${row.variant} table has its pager under it`, async ({ page }) => {
    const tables = new TablesPage(page);
    await tables.open();
    await expect(tables.locatePagerOfTable(row.index)).toBeVisible();
  });
}

test('F-09 AC-1: the loading sample is a busy status named «Завантаження співробітників»', async ({
  page,
}) => {
  const tables = new TablesPage(page);
  await tables.open();
  await expect(tables.loadingStatus).toHaveCount(1);
  await expect(tables.loadingStatus).toHaveText(LOADING_LABEL);
  await expect(tables.loadingStatus).toHaveAttribute('aria-busy', 'true');
});
