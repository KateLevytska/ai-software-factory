import { ReportKind } from '@shared/models/report-kind.enum';
import type { ReportFormModel, ReportQuery } from '../models/reports.model';

/** What the form asks of the API, or nothing while the period is not chosen; the hotel's empty choice is all of them. */
export function buildReportQuery(model: ReportFormModel): ReportQuery | null {
  if (model.period === null) return null;
  return {
    type: model.type === ReportKind.Hotels ? ReportKind.Hotels : ReportKind.Staff,
    hotelId: model.hotelId === '' ? null : model.hotelId,
    from: model.period.checkIn,
    to: model.period.checkOut,
  };
}
