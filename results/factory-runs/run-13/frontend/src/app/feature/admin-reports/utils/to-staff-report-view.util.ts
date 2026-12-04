import type { StaffReport } from '@shared/api/generated/api-models';
import { ReportKind } from '@shared/models/report-kind.enum';
import type { ReportTableRow } from '@shared/models/report-table-row.model';
import type { ReportViewModel } from '../models/reports.model';
import { buildReportCell } from './build-report-cell.util';

/** The staff report as the table says it: a receptionist by name (their e-mail when they have none), then the four counts. */
export function toStaffReportView(report: StaffReport): ReportViewModel {
  const rows = report.items.map<ReportTableRow>(item => ({
    key: item.receptionistId,
    name: [item.firstName, item.lastName].filter(Boolean).join(' ') || item.email,
    cells: [item.confirmed, item.rejected, item.callsRequested, item.created].map(count =>
      buildReportCell(String(count))
    ),
  }));
  return { type: ReportKind.Staff, empty: report.empty, rows };
}
