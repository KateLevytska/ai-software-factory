import { ReportType } from './report-type.enum';

/** A report asked for: its type, its days from–to (both counted) and, maybe, one hotel. */
export interface ReportQuery {
  readonly type: ReportType;
  readonly from: string;
  readonly to: string;
  readonly hotelId: string;
}
