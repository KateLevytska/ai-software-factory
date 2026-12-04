import { DATA_TABLE_CELL_CLASS } from '../models/data-table-cell-tone.constants';
import type { DataTableCellTone } from '../models/data-table-cell-tone.enum';
import type { DataTableColumn } from '../models/data-table-column.model';

/** The classes of each body cell of a row, in the order of the columns: the tone the page gives that cell, as a `td` class. */
export function listCellClasses<T>(
  row: T,
  columns: readonly DataTableColumn[],
  toneOf: (row: T, column: DataTableColumn) => DataTableCellTone
): string[] {
  return columns.map(column => DATA_TABLE_CELL_CLASS[toneOf(row, column)]);
}
