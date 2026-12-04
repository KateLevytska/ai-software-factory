import type { DataTableColumn } from './data-table-column.model';

/** What the `cell` template of `ht-data-table` receives: the row (`let-row`) and the column of the cell. */
export interface DataTableCellContext<T> {
  readonly $implicit: T;
  readonly column: DataTableColumn;
}
