import type { DataTableSort } from '../models/data-table-sort.model';
import { SortDirection } from '../models/sort-direction.enum';

/**
 * The sort a press on a column header leads to: another column starts ascending, the sorted column
 * turns round (ascending, then descending, then ascending again).
 */
export function findNextSort(current: DataTableSort | null, key: string): DataTableSort {
  const turning = current?.key === key && current.direction === SortDirection.Ascending;
  return { key, direction: turning ? SortDirection.Descending : SortDirection.Ascending };
}
