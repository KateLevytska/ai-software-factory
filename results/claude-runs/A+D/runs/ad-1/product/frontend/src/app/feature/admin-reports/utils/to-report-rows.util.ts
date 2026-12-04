import { HotelReport, StaffReport } from '@shared/api/generated/api-models';
import { DataRow } from '@shared/models/data-row.model';
import { formatPrice } from '@shared/utils/format-price.util';

/** No mean rating: nobody left a review in the period. */
const NO_RATING = '—';
const RATING_DECIMALS = 1;

const isHotelReport = (report: HotelReport | StaffReport): report is HotelReport =>
  report.rows.some(row => 'hotelId' in row);

/** A report's rows as the table shows them: money formatted, the mean rating to one decimal. */
export function toReportRows(report: HotelReport | StaffReport): DataRow[] {
  if (isHotelReport(report))
    return report.rows.map(({ hotelId, meanRating, revenue, currency, ...row }) => ({
      ...row,
      id: hotelId,
      revenue: formatPrice(revenue, currency),
      rating: meanRating === null ? NO_RATING : meanRating.toFixed(RATING_DECIMALS),
    }));
  return (report as StaffReport).rows.map(({ receptionistId, hotel, ...row }) => ({
    ...row,
    id: receptionistId,
    hotel: hotel ?? NO_RATING,
  }));
}
