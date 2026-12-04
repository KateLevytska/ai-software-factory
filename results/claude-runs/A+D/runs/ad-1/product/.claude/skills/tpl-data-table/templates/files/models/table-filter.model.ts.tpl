/** What a table's rows are filtered by: words anywhere in a row and the statuses to keep (none: all). */
export interface TableFilter {
  readonly query: string;
  readonly statuses: readonly string[];
}
