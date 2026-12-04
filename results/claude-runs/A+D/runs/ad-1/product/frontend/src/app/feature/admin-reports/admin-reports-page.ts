import { Component, computed, inject, signal } from '@angular/core';
import { FormField, form, required, submit } from '@angular/forms/signals';
import { ButtonDirective } from 'primeng/button';
import { Select } from 'primeng/select';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { describeRequestFailure } from '@core/errors/describe-request-failure.util';
import { toAppError } from '@core/errors/to-app-error';
import { LoadStatus } from '@shared/models/load-status.enum';
import { StayRange } from '@shared/models/stay-range.model';
import { AdminHotelService } from '@shared/services/admin-hotel-service/admin-hotel-service';
import { AlertMessage } from '@shared/ui/alert-message/alert-message';
import { DataTable } from '@shared/ui/data-table/data-table';
import { DateRangeField } from '@shared/ui/date-range-field/date-range-field';
import { FilterBar } from '@shared/ui/filter-bar/filter-bar';
import { Icon } from '@shared/ui/icon/icon';
import { SearchField } from '@shared/ui/search-field/search-field';
import { chooseLoadStatus } from '@shared/utils/choose-load-status.util';
import { formatPeriod } from '@shared/utils/format-period.util';
import { readResourceValue } from '@shared/utils/read-resource-value.util';
import {
  ADMIN_REPORTS_TEXT,
  REPORT_COLUMNS,
  REPORT_PERIOD_TEXT,
  REPORT_TABLE_TEXT,
  REPORT_TYPE_LABELS,
} from './models/admin-reports.constants';
import { ReportQuery } from './models/report-query.model';
import { ReportType } from './models/report-type.enum';
import { ReportService } from './services/report-service/report-service';
import { buildDefaultPeriod } from './utils/build-default-period.util';
import { toReportRows } from './utils/to-report-rows.util';

interface ReportForm {
  type: ReportType;
  hotelId: string;
  period: StayRange | null;
}

/**
 * Reports for admins (pattern report-builder, DEF-UI-10, BKG-RPT-001): the hotel, the report and a
 * period of days up to today, then "Build"; the result in a table with its CSV, or "No data to
 * show" with Download off when nothing happened in the period. PDF and Excel come later from the
 * server.
 */
@Component({
  selector: 'ht-admin-reports-page',
  imports: [
    FormField,
    ButtonDirective,
    Select,
    AlertMessage,
    DataTable,
    DateRangeField,
    FilterBar,
    Icon,
    SearchField,
  ],
  templateUrl: './admin-reports-page.html',
})
export class AdminReportsPage {
  private readonly reports = inject(ReportService);
  private readonly hotels = inject(AdminHotelService);

  protected readonly text = ADMIN_REPORTS_TEXT;
  protected readonly periodText = REPORT_PERIOD_TEXT;
  protected readonly tableText = REPORT_TABLE_TEXT;
  protected readonly loadStatus = LoadStatus;
  protected readonly pageSize = PRODUCT_CONFIG.domain.pages.staff;
  protected readonly today = new Date();
  protected readonly borderless = { root: { class: 'w-full border-0 shadow-none' } };
  protected readonly typeChoices = Object.values(ReportType).map(type => ({
    label: REPORT_TYPE_LABELS[type],
    value: type,
  }));
  private readonly hotelList = this.hotels.readHotels();
  protected readonly hotelChoices = computed(() => [
    { label: ADMIN_REPORTS_TEXT.allHotels, value: '' },
    ...(readResourceValue(this.hotelList)?.items ?? []).map(hotel => ({
      label: hotel.name,
      value: hotel.id,
    })),
  ]);
  protected readonly model = signal<ReportForm>({
    type: ReportType.Hotels,
    hotelId: '',
    period: buildDefaultPeriod(this.today),
  });
  protected readonly reportForm = form(this.model, fields => {
    required(fields.period, { message: REPORT_PERIOD_TEXT.pickBoth });
  });
  private readonly query = signal<ReportQuery | undefined>(undefined);
  protected readonly report = this.reports.readReport(this.query);
  private readonly answer = computed(() => readResourceValue(this.report));
  protected readonly built = computed(() => Boolean(this.query()));
  protected readonly status = computed(() =>
    chooseLoadStatus({
      loading: this.report.isLoading(),
      failed: Boolean(this.report.error()),
      empty: Boolean(this.answer()?.empty),
    })
  );
  protected readonly failure = computed(() => {
    const error = this.report.error();
    return error ? describeRequestFailure(toAppError(error), ADMIN_REPORTS_TEXT.failures) : null;
  });
  protected readonly heading = computed(() => {
    const query = this.query();
    return query
      ? ADMIN_REPORTS_TEXT.heading(
          REPORT_TYPE_LABELS[query.type],
          formatPeriod(query.from, query.to)
        )
      : '';
  });
  protected readonly columns = computed(
    () => REPORT_COLUMNS[this.query()?.type ?? ReportType.Hotels]
  );
  protected readonly rows = computed(() => {
    const answer = this.answer();
    return answer ? toReportRows(answer) : [];
  });
  protected readonly exportName = computed(() => {
    const query = this.query();
    return query ? `report-${query.type}-${query.from}-${query.to}` : 'report';
  });

  protected async build(): Promise<void> {
    await submit(this.reportForm, async () => {
      const { type, hotelId, period } = this.model();
      if (period) this.query.set({ type, hotelId, from: period.checkIn, to: period.checkOut });
      return undefined;
    });
  }
}
