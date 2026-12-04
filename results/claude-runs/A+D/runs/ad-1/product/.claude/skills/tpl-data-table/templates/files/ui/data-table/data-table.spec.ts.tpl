import { describe, it, expect, beforeEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DataTable } from './data-table';
import { DataColumn } from '../../models/data-column.model';
import { DataRow } from '../../models/data-row.model';
import { DataTableTexts } from '../../models/data-table-texts.model';

const TEXTS: DataTableTexts = {
  search: 'Пошук',
  statusFilter: 'Усі статуси',
  selected: (selected, total) => `Вибрано ${selected} з ${total}`,
  clearSelection: 'Зняти вибір',
  empty: 'Немає даних для показу',
  downloadCsv: 'Завантажити CSV',
};
const COLUMNS: DataColumn[] = [
  { field: 'name', header: "Ім'я" },
  { field: 'status', header: 'Статус' },
];
const ROWS: DataRow[] = [
  { id: '1', name: 'Олена Іваненко', status: 'Активний' },
  { id: '2', name: 'Петро Коваль', status: 'Заблокований' },
];

@Component({
  imports: [DataTable],
  template: `<__prefix__-data-table
    [rows]="rows()"
    [columns]="columns"
    [texts]="texts"
    [statuses]="[{ label: 'Активний' }, { label: 'Заблокований' }]"
    statusField="status"
    [selectable]="true"
    [pageSize]="10"
    [(selection)]="selected"
  >
    <button tableActions type="button">Заблокувати</button>
  </__prefix__-data-table>`,
})
class Host {
  readonly rows = signal<DataRow[]>(ROWS);
  readonly columns = COLUMNS;
  readonly texts = TEXTS;
  readonly selected = signal<DataRow[]>([]);
}

describe('DataTable', () => {
  let fixture: ComponentFixture<Host>;
  let element: HTMLElement;
  const findBodyRows = () => Array.from(element.querySelectorAll('tbody tr'));

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    element = fixture.nativeElement;
  });

  it('shows a row per record with each column', () => {
    expect(findBodyRows()).toHaveLength(2);
    expect(element.querySelector('tbody')?.textContent).toContain('Петро Коваль');
  });

  it('finds words in any column', async () => {
    const search = element.querySelector<HTMLInputElement>('input[type="search"]');
    if (search) search.value = 'коваль';
    search?.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(findBodyRows()).toHaveLength(1);
  });

  it('says how many rows are selected and keeps the actions on them', async () => {
    fixture.componentInstance.selected.set([ROWS[0] as DataRow]);
    await fixture.whenStable();
    expect(element.textContent).toContain('Вибрано 1 з 2');
    expect(element.querySelector('[tableActions]')?.textContent).toBe('Заблокувати');
  });

  it('says there is no data', async () => {
    fixture.componentInstance.rows.set([]);
    await fixture.whenStable();
    expect(element.querySelector('tbody')?.textContent).toContain('Немає даних для показу');
  });
});
