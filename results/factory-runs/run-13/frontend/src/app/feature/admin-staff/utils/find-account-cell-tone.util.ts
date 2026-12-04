import { DataTableCellTone } from '@shared/models/data-table-cell-tone.enum';
import type { DataTableColumn } from '@shared/models/data-table-column.model';
import { StaffColumn } from '@shared/models/staff-column.enum';
import type { StaffRowViewModel } from '../models/staff.model';

const PLAIN_COLUMNS: ReadonlySet<string> = new Set([StaffColumn.Status]);
const SECONDARY_COLUMNS: ReadonlySet<string> = new Set([
  StaffColumn.CreatedAt,
  StaffColumn.LastSignIn,
]);

/** The colour of a cell's words: the badge has its own, the dates and a name not yet given are secondary, the rest is the text colour. */
export function findAccountCellTone(
  row: StaffRowViewModel,
  column: DataTableColumn
): DataTableCellTone {
  if (PLAIN_COLUMNS.has(column.key)) return DataTableCellTone.Plain;
  const muted =
    SECONDARY_COLUMNS.has(column.key) || (column.key === StaffColumn.Name && !row.hasName);
  return muted ? DataTableCellTone.Secondary : DataTableCellTone.Default;
}
