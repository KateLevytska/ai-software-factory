import type { ReportTableCell } from '@shared/models/report-table-row.model';

/** One value of a report row; `muted` draws a value that says there is none quieter. */
export function buildReportCell(text: string, muted = false): ReportTableCell {
  return { text, muted };
}
