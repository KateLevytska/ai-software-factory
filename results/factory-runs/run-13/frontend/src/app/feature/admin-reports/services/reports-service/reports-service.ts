import { LOCALE_ID, Service, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { rxResource } from '@angular/core/rxjs-interop';
import { EMPTY, Observable, expand, map, reduce } from 'rxjs';
import type { AdminHotelPage, HotelsReport, StaffReport } from '@shared/api/generated/api-models';
import type { SelectOption } from '@shared/models/select-option.model';
import { ADMIN_REPORTS_CONFIG } from '../../admin-reports.config';
import { ReportsEndpoint } from '../../models/reports-endpoint.enum';
import { ReportKind } from '@shared/models/report-kind.enum';
import type { ReportQuery } from '../../models/reports.model';
import { toHotelsReportView } from '../../utils/to-hotels-report-view.util';
import { toStaffReportView } from '../../utils/to-staff-report-view.util';

/** Builds the reports and lists the hotels to choose one from, through the API (UC-22); the base URL is the interceptor's (FE-DATA-01 … FE-DATA-05). */
@Service()
export class ReportsService {
  private readonly http = inject(HttpClient);
  private readonly locale = inject(LOCALE_ID);

  /** Every hotel by name, read page after page, to choose the report's hotel from (DEF-FORM-01). */
  createHotelOptionsResource() {
    return rxResource<readonly SelectOption[], undefined>({
      stream: () => this.readHotelPages(),
    });
  }

  /** One report of the period, for all hotels or one; the CSV is made by the page from the same rows. */
  build(query: ReportQuery) {
    let params = new HttpParams().set('from', query.from).set('to', query.to);
    if (query.hotelId !== null) params = params.set('hotelId', query.hotelId);
    if (query.type === ReportKind.Staff) {
      return this.http
        .get<StaffReport>(ReportsEndpoint.Staff, { params })
        .pipe(map(report => toStaffReportView(report)));
    }
    return this.http
      .get<HotelsReport>(ReportsEndpoint.Hotels, { params })
      .pipe(map(report => toHotelsReportView(report, this.locale)));
  }

  private readHotelPages(): Observable<readonly SelectOption[]> {
    const readPage = (page: number) =>
      this.http.get<AdminHotelPage>(ReportsEndpoint.HotelOptions, {
        params: { page, size: ADMIN_REPORTS_CONFIG.hotelOptionsSize },
      });
    return readPage(0).pipe(
      expand(result => (hasNextPage(result) ? readPage(result.page + 1) : EMPTY)),
      reduce<AdminHotelPage, readonly SelectOption[]>(
        (options, result) => [
          ...options,
          ...result.items.map(hotel => ({ value: hotel.id, label: hotel.name })),
        ],
        []
      )
    );
  }
}

/** Whether the API holds hotels after this page (pages count from 0). */
function hasNextPage(result: AdminHotelPage): boolean {
  return (result.page + 1) * result.size < result.total;
}
