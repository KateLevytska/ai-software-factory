import { Service, Signal } from '@angular/core';
import { HttpResourceRef, httpResource } from '@angular/common/http';
import { HotelReport, StaffReport } from '@shared/api/generated/api-models';
import { ReportEndpoint } from '../../models/report-endpoint.enum';
import { ReportQuery } from '../../models/report-query.model';
import { ReportType } from '../../models/report-type.enum';

const REPORT_PATHS: Readonly<Record<ReportType, ReportEndpoint>> = {
  [ReportType.Hotels]: ReportEndpoint.Hotels,
  [ReportType.Staff]: ReportEndpoint.Staff,
};

/** The admin's reports (BKG-RPT-001): read once "Build" names the query; nothing before. */
@Service()
export class ReportService {
  readReport(
    query: Signal<ReportQuery | undefined>
  ): HttpResourceRef<HotelReport | StaffReport | undefined> {
    return httpResource<HotelReport | StaffReport>(() => {
      const value = query();
      if (!value) return undefined;
      const { type, from, to, hotelId } = value;
      return { url: REPORT_PATHS[type], params: { from, to, ...(hotelId ? { hotelId } : {}) } };
    });
  }
}
