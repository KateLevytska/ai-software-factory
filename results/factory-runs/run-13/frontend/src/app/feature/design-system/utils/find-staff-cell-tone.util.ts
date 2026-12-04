import { DataTableCellTone } from '@shared/models/data-table-cell-tone.enum';
import type { DataTableColumn } from '@shared/models/data-table-column.model';
import {
  STAFF_CELL_TONES,
  STAFF_OPTIONAL_VALUES,
  type StaffSampleRow,
} from '../models/table-samples.constants';

/**
 * The tone of a cell of the staff table sample, as the template draws it: the status badge has no
 * colour of its own, the dates are secondary, and so is a value that is missing («Ще не вказано», «—»).
 */
export function findStaffCellTone(row: StaffSampleRow, column: DataTableColumn): DataTableCellTone {
  const fixed = STAFF_CELL_TONES[column.key];
  if (fixed) return fixed;
  return STAFF_OPTIONAL_VALUES[column.key]?.(row) === null
    ? DataTableCellTone.Secondary
    : DataTableCellTone.Default;
}
