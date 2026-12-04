import type { SortDirection } from './sort-direction.enum';

/** The column a table is sorted by and the direction: what the page sends to the server. */
export interface DataTableSort {
  readonly key: string;
  readonly direction: SortDirection;
}
