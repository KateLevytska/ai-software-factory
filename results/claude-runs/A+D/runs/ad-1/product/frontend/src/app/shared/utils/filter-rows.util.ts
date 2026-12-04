import { DataRow } from '../models/data-row.model';
import { TableFilter } from '../models/table-filter.model';

/** The rows whose shown values contain the query (any case) and whose status is one of the chosen. */
export function filterRows(
  rows: readonly DataRow[],
  filter: TableFilter,
  statusField: string | null
): DataRow[] {
  const query = filter.query.trim().toLocaleLowerCase();
  return rows.filter(row => {
    const status = statusField ? String(row[statusField] ?? '') : '';
    const statusMatches = filter.statuses.length === 0 || filter.statuses.includes(status);
    const queryMatches =
      query === '' ||
      Object.values(row).some(value =>
        String(value ?? '')
          .toLocaleLowerCase()
          .includes(query)
      );
    return statusMatches && queryMatches;
  });
}
