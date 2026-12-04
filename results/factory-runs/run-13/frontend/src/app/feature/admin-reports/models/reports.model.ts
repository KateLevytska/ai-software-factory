import type { StayRange } from '@shared/models/stay-range.model';
import type { ReportTableRow } from '@shared/models/report-table-row.model';
import { ReportKind } from '@shared/models/report-kind.enum';

/** The fields of the form: the type, the hotel (empty: all of them) and the period, as the person chose them. */
export interface ReportFormModel {
  type: string;
  hotelId: string;
  period: StayRange | null;
}

/** What is asked of the API: the period's days are inclusive (BKG-RPT-001). */
export interface ReportQuery {
  readonly type: ReportKind;
  readonly hotelId: string | null;
  readonly from: string;
  readonly to: string;
}

/** A built report as the page shows it (FE-DATA-03): the rows as words, and whether there is nothing to show. */
export interface ReportViewModel {
  readonly type: ReportKind;
  readonly empty: boolean;
  readonly rows: readonly ReportTableRow[];
}
