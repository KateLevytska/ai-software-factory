import { REPORT_FILE } from '../models/admin-reports.constants';
import type { ReportQuery } from '../models/reports.model';

/** The CSV's file name: the report's type and the period, e.g. `hotels-2026-11-01-2026-11-30.csv`. */
export function buildReportFileName(query: ReportQuery): string {
  return `${query.type}-${query.from}-${query.to}${REPORT_FILE.extension}`;
}
