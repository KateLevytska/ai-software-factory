import { Component, signal } from '@angular/core';
import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DataTableCellTone } from '@shared/models/data-table-cell-tone.enum';
import type { DataTableColumn } from '@shared/models/data-table-column.model';
import type { DataTableSort } from '@shared/models/data-table-sort.model';
import { DataTableVariant } from '@shared/models/data-table-variant.enum';
import { SortDirection } from '@shared/models/sort-direction.enum';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { DataTable } from './data-table';
import { DATA_TABLE_TEXT } from './data-table.constants';

interface StaffRow {
  readonly id: string;
  readonly name: string;
  readonly email: string;
}

const COLUMNS: readonly DataTableColumn[] = [
  { key: 'name', header: "Ім'я", sortable: true },
  { key: 'email', header: 'Електронна пошта' },
  { key: 'added', header: 'Додано', sortable: true },
];

const ROWS: readonly StaffRow[] = [
  { id: 'r1', name: 'Олена Мельник', email: 'olena.melnyk@mail.com' },
  { id: 'r2', name: 'Марія Коваль', email: 'maria@mail.com' },
];

@Component({
  imports: [DataTable],
  template: `<ht-data-table
    [variant]="variant()"
    [columns]="columns"
    [rows]="rows"
    [rowKey]="rowKey"
    [rowLabel]="rowLabel"
    [cellTone]="cellTone"
    [(selected)]="selected"
    [(sortedBy)]="sort"
    [(page)]="page"
    [pageCount]="pageCount()"
    loadingLabel="Завантаження співробітників"
  >
    <p slot="bar">bar</p>
    <ng-template #cell let-row let-column="column"
      ><span [attr.data-column]="column.key">{{ row[column.key] ?? '—' }}</span></ng-template
    >
  </ht-data-table>`,
})
class Host {
  protected readonly columns = COLUMNS;
  protected readonly rows = ROWS;
  protected readonly rowKey = (row: StaffRow): string => row.id;
  protected readonly rowLabel = (row: StaffRow): string => row.name;
  protected readonly cellTone = (_row: StaffRow, column: DataTableColumn): DataTableCellTone =>
    ({ email: DataTableCellTone.Plain, added: DataTableCellTone.Secondary })[column.key] ??
    DataTableCellTone.Default;
  readonly variant = signal(DataTableVariant.Default);
  readonly selected = signal<readonly string[]>([]);
  readonly sort = signal<DataTableSort | null>({ key: 'name', direction: SortDirection.Ascending });
  readonly page = signal(1);
  readonly pageCount = signal(3);
}

describe('DataTable', () => {
  let fixture: ComponentFixture<Host>;
  let element: HTMLElement;

  const listHeaders = (): HTMLElement[] => [...element.querySelectorAll<HTMLElement>('thead th')];
  const listBodyRows = (): HTMLElement[] => [...element.querySelectorAll<HTMLElement>('tbody tr')];
  const listRowBoxes = (): HTMLInputElement[] => [
    ...element.querySelectorAll<HTMLInputElement>('tbody input[type="checkbox"]'),
  ];
  const render = async (): Promise<void> => {
    await fixture.whenStable();
    await new Promise(resolve => setTimeout(resolve));
    await fixture.whenStable();
  };

  beforeEach(async () => {
    setFakeBrowserApis();
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    element = fixture.nativeElement;
    await render();
  });

  it('F-09 AC-1: draws a header for each column and a row for each item, with the cell template', () => {
    expect(listHeaders().map(header => header.textContent?.trim())).toEqual([
      DATA_TABLE_TEXT.selectAll,
      "Ім'я",
      'Електронна пошта',
      'Додано',
    ]);
    expect(listBodyRows()).toHaveLength(2);
    expect(listBodyRows()[0].querySelector('[data-column="email"]')?.textContent).toBe(
      'olena.melnyk@mail.com'
    );
    expect(element.querySelector('[slot="bar"]')?.textContent).toBe('bar');
    expect(element.querySelector('nav')).not.toBeNull();
  });

  it('F-09 AC-1: gives each td the classes of the tone the page chose for its column', () => {
    const cells = [...listBodyRows()[0].querySelectorAll('td')].map(cell => cell.className);
    // The box cell, then name (text colour), e-mail (no colour of its own) and added (secondary).
    expect(cells.slice(1)).toEqual([
      'px-4 py-2 text-text',
      'px-4 py-2',
      'px-4 py-2 text-text-secondary',
    ]);
  });

  it('F-09 AC-2: announces the sort on the sortable headers only, with an arrow on the sorted one', () => {
    expect(listHeaders().map(header => header.getAttribute('aria-sort'))).toEqual([
      null,
      'ascending',
      null,
      'none',
    ]);
    expect(listHeaders()[1].querySelector('use')?.getAttribute('href')).toContain('chevron-up');
    expect(listHeaders()[3].querySelector('use')).toBeNull();
    expect(listHeaders()[2].querySelector('button')).toBeNull();
  });

  it('F-09 AC-2: sorts by a column with its button, turning the sorted one round', async () => {
    listHeaders()[3].querySelector('button')?.click();
    await render();
    expect(fixture.componentInstance.sort()).toEqual({
      key: 'added',
      direction: SortDirection.Ascending,
    });
    listHeaders()[3].querySelector('button')?.click();
    await render();
    expect(fixture.componentInstance.sort()?.direction).toBe(SortDirection.Descending);
    expect(listHeaders()[3].getAttribute('aria-sort')).toBe('descending');
    expect(listHeaders()[3].querySelector('use')?.getAttribute('href')).toContain('chevron-down');
  });

  it('F-09 AC-2: names each row box by the row and marks a chosen row', async () => {
    expect(element.querySelectorAll('tbody .sr-only')[0].textContent).toBe(
      DATA_TABLE_TEXT.selectRow('Олена Мельник')
    );
    expect(listBodyRows().map(row => row.getAttribute('aria-selected'))).toEqual([
      'false',
      'false',
    ]);
    listRowBoxes()[1].click();
    await render();
    expect(fixture.componentInstance.selected()).toEqual(['r2']);
    expect(listBodyRows().map(row => row.getAttribute('aria-selected'))).toEqual(['false', 'true']);
  });

  it('F-09 AC-2: chooses and clears every row with the header box', async () => {
    const all = element.querySelector<HTMLInputElement>('thead input[type="checkbox"]')!;
    all.click();
    await render();
    expect(fixture.componentInstance.selected()).toEqual(['r1', 'r2']);
    expect(listRowBoxes().every(box => box.checked)).toBe(true);
    all.click();
    await render();
    expect(fixture.componentInstance.selected()).toEqual([]);
  });

  it('F-09 AC-2: the header box is chosen when every row is', async () => {
    fixture.componentInstance.selected.set(['r1', 'r2']);
    await render();
    expect(element.querySelector<HTMLInputElement>('thead input[type="checkbox"]')?.checked).toBe(
      true
    );
  });

  it('F-09 AC-1: the archive variant has no boxes, no chosen state and a narrower table', async () => {
    fixture.componentInstance.variant.set(DataTableVariant.Archive);
    await render();
    expect(element.querySelector('input[type="checkbox"]')).toBeNull();
    expect(listBodyRows().map(row => row.hasAttribute('aria-selected'))).toEqual([false, false]);
    expect(element.querySelector('table')?.classList.contains('min-w-[52rem]')).toBe(true);
  });

  it('F-09 AC-1: the loading variant shows skeleton rows announced as busy, without a table', async () => {
    fixture.componentInstance.variant.set(DataTableVariant.Loading);
    await render();
    const root = element.querySelector('[role="status"]');
    expect(root?.getAttribute('aria-busy')).toBe('true');
    expect(root?.querySelector('.sr-only')?.textContent).toBe('Завантаження співробітників');
    expect(element.querySelector('table')).toBeNull();
    expect(root?.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0);
  });

  it('F-09 AC-3: scrolls sideways inside its own container, never the page', () => {
    const container = element.querySelector('table')?.parentElement;
    expect(container?.classList.contains('overflow-x-auto')).toBe(true);
  });

  it('F-44 AC-1: has no pager and no footer line when the rows fit on one page', async () => {
    expect(element.querySelector('ht-pager nav')).not.toBeNull();
    fixture.componentInstance.pageCount.set(1);
    await render();
    expect(element.querySelector('ht-pager')).toBeNull();
    expect(element.querySelector('.border-t.p-3')).toBeNull();
  });
});
