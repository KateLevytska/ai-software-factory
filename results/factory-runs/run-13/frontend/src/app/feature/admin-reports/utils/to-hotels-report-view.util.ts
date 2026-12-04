import type { HotelsReport } from '@shared/api/generated/api-models';
import { ReportKind } from '@shared/models/report-kind.enum';
import type { ReportTableRow } from '@shared/models/report-table-row.model';
import { formatPrice } from '@shared/utils/format-price.util';
import { formatScore } from '@shared/utils/format-score.util';
import type { ReportViewModel } from '../models/reports.model';
import { buildReportCell } from './build-report-cell.util';

/** What a hotel without a rating in the period shows in its score column. */
const NO_SCORE = '—';

/** The hotels report as the table says it: revenue by the shared formatter, the score with one decimal or «—». */
export function toHotelsReportView(report: HotelsReport, locale: string): ReportViewModel {
  const rows = report.items.map<ReportTableRow>(item => ({
    key: item.hotelId,
    name: item.name,
    cells: [
      buildReportCell(String(item.bookingsCreated)),
      buildReportCell(String(item.nights)),
      buildReportCell(formatPrice(item.revenue.amount, item.revenue.currency, locale)),
      item.meanRating === null
        ? buildReportCell(NO_SCORE, true)
        : buildReportCell(formatScore(item.meanRating, locale)),
    ],
  }));
  return { type: ReportKind.Hotels, empty: report.empty, rows };
}
