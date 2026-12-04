import type { DataTableSort } from '../models/data-table-sort.model';

/** What `aria-sort` of a sortable column header says: its direction when it is the sorted one, else `none`. */
export function describeSort(current: DataTableSort | null, key: string): string {
  return current?.key === key ? current.direction : 'none';
}
