import type { ReportTableRow } from '@shared/models/report-table-row.model';
import { ADMIN_REPORTS_CONFIG } from '../admin-reports.config';

/** A value that starts with one of these is read as a formula by a spreadsheet (CSV injection). */
const FORMULA_START = /^[=+\-@\t\r]/;
const NEEDS_QUOTES = /[",\r\n]/;

/** One cell as text: a formula-like value gets a leading apostrophe, so it stays text; quotes are doubled. */
function toCsvCell(value: string): string {
  const text = FORMULA_START.test(value) ? `'${value}` : value;
  return NEEDS_QUOTES.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** The CSV of a report: the table's columns, then its rows, with the same values, in the table's order (UC-22). */
export function buildReportCsv(
  columns: readonly string[],
  rows: readonly ReportTableRow[]
): string {
  const { csvSeparator, csvLineBreak, csvByteOrderMark } = ADMIN_REPORTS_CONFIG;
  const lines = [columns, ...rows.map(row => [row.name, ...row.cells.map(cell => cell.text)])];
  const body = lines.map(line => line.map(toCsvCell).join(csvSeparator)).join(csvLineBreak);
  return `${csvByteOrderMark}${body}${csvLineBreak}`;
}
