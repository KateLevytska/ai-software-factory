import { describe, it, expect } from 'vitest';
import { DataTableCellTone } from '../models/data-table-cell-tone.enum';
import type { DataTableColumn } from '../models/data-table-column.model';
import { listCellClasses } from './list-cell-classes.util';

const COLUMNS: readonly DataTableColumn[] = [
  { key: 'name', header: 'Name' },
  { key: 'date', header: 'Date' },
  { key: 'status', header: 'Status' },
];

describe('listCellClasses', () => {
  it('F-09 AC-1: gives each cell the td classes of the tone the page chose for it, in column order', () => {
    const tones: Record<string, DataTableCellTone> = {
      name: DataTableCellTone.Default,
      date: DataTableCellTone.Secondary,
      status: DataTableCellTone.Plain,
    };
    expect(listCellClasses({}, COLUMNS, (_row, column) => tones[column.key])).toEqual([
      'px-4 py-2 text-text',
      'px-4 py-2 text-text-secondary',
      'px-4 py-2',
    ]);
  });

  it('F-09 AC-1: lets the row decide the tone of a cell', () => {
    const findTone = (row: { empty: boolean }): DataTableCellTone =>
      row.empty ? DataTableCellTone.Secondary : DataTableCellTone.Default;
    expect(listCellClasses({ empty: true }, COLUMNS.slice(0, 1), findTone)).toEqual([
      'px-4 py-2 text-text-secondary',
    ]);
    expect(listCellClasses({ empty: false }, COLUMNS.slice(0, 1), findTone)).toEqual([
      'px-4 py-2 text-text',
    ]);
  });
});
