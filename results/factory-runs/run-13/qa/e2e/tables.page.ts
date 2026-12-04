import { type Locator, type Page } from '@playwright/test';
import { DesignSystemPage } from './design-system.page.ts';
import { GallerySection } from '../support/design-system-texts.ts';
import { buildSelectRowName, PAGER_NAME } from '../support/tables-texts.ts';

/** The tabs, pager and staff table of the gallery at /design-system: the samples are told apart by their order. */
export class TablesPage {
  readonly gallery: DesignSystemPage;
  readonly tabs: Locator;
  readonly pager: Locator;
  readonly dataTable: Locator;
  readonly tablists: Locator;
  readonly tables: Locator;
  readonly loadingStatus: Locator;

  constructor(private readonly page: Page) {
    this.gallery = new DesignSystemPage(page);
    this.tabs = this.gallery.locateSection(GallerySection.Tabs);
    this.pager = this.gallery.locateSection(GallerySection.Pager);
    this.dataTable = this.gallery.locateSection(GallerySection.DataTable);
    this.tablists = this.tabs.getByRole('tablist');
    this.tables = this.dataTable.getByRole('table');
    this.loadingStatus = this.dataTable.getByRole('status');
  }

  async open(): Promise<void> {
    await this.gallery.open();
  }

  locateTablist(index: number): Locator {
    return this.tablists.nth(index);
  }

  locateTab(index: number, name: string): Locator {
    return this.locateTablist(index).getByRole('tab', { name, exact: true });
  }

  /** The panel of the tab strip at that index (strips and panels are drawn in pairs). */
  locateTabpanel(index: number): Locator {
    return this.tabs.getByRole('tabpanel').nth(index);
  }

  locatePager(index: number): Locator {
    return this.pager.getByRole('navigation', { name: PAGER_NAME }).nth(index);
  }

  locatePagerOfTable(index: number): Locator {
    return this.dataTable.getByRole('navigation', { name: PAGER_NAME }).nth(index);
  }

  locateButton(pager: Locator, name: string): Locator {
    return pager.getByRole('button', { name, exact: true });
  }

  /** The names of the page buttons of a pager that are marked as the current page (`aria-current="page"`). */
  async readCurrentPages(pager: Locator): Promise<string[]> {
    return pager
      .getByRole('button')
      .evaluateAll(buttons =>
        buttons
          .filter(button => button.getAttribute('aria-current') === 'page')
          .map(button => button.getAttribute('aria-label') ?? '')
      );
  }

  /** The names of the page buttons a pager lists, left to right (its arrows are not pages). */
  async readPageNames(pager: Locator): Promise<string[]> {
    return pager
      .getByRole('button')
      .evaluateAll(buttons =>
        buttons
          .map(button => button.getAttribute('aria-label') ?? '')
          .filter(label => label.startsWith('Сторінка '))
      );
  }

  locateTable(index: number): Locator {
    return this.tables.nth(index);
  }

  /** The sortable column header (`th`) that holds the button of that name. */
  locateColumnHeader(table: Locator, name: string): Locator {
    return table
      .getByRole('columnheader')
      .filter({ has: this.page.getByRole('button', { name, exact: true }) });
  }

  locateSortButton(table: Locator, name: string): Locator {
    return table.getByRole('button', { name, exact: true });
  }

  locateRowBox(table: Locator, person: string): Locator {
    return table.getByRole('checkbox', { name: buildSelectRowName(person) });
  }

  locateRow(table: Locator, person: string): Locator {
    return table
      .getByRole('row')
      .filter({ has: this.page.getByRole('checkbox', { name: buildSelectRowName(person) }) });
  }
}
