import { NgOptimizedImage } from '@angular/common';
import { Component, LOCALE_ID, computed, inject, signal } from '@angular/core';
import { FormField, form, validate } from '@angular/forms/signals';
import { RequestState } from '@core/errors/request-state';
import { BRAND_CONFIG } from '@core/config/brand.config';
import { ButtonType } from '@shared/models/button-type.enum';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { ReportCardVariant } from '@shared/models/report-card-variant.enum';
import { ReportKind } from '@shared/models/report-kind.enum';
import type { SelectOption } from '@shared/models/select-option.model';
import { Button } from '@shared/ui/button/button';
import { DateRangeField } from '@shared/ui/date-range-field/date-range-field';
import { EmptyState } from '@shared/ui/empty-state/empty-state';
import { ErrorState } from '@shared/ui/error-state/error-state';
import { Icon } from '@shared/ui/icon/icon';
import { PageHead } from '@shared/ui/page-head/page-head';
import { PhotoBackdrop } from '@shared/ui/photo-backdrop/photo-backdrop';
import { Preloader } from '@shared/ui/preloader/preloader';
import { ReportCard } from '@shared/ui/report-card/report-card';
import { ReportForm } from '@shared/ui/report-form/report-form';
import { REPORT_TABLE_TEXT } from '@shared/ui/report-table/report-table.constants';
import { ReportTable } from '@shared/ui/report-table/report-table';
import { SelectField } from '@shared/ui/select-field/select-field';
import { findZoneToday } from '@shared/utils/find-zone-today.util';
import { submitValidForm } from '@shared/utils/submit-valid-form.util';
import {
  ADMIN_REPORTS_TEXT,
  REPORT_FAILURE_TEXTS,
  REPORT_TYPE_OPTIONS,
} from './models/admin-reports.constants';
import { ReportView } from './models/report-view.enum';
import type { ReportFormModel, ReportQuery, ReportViewModel } from './models/reports.model';
import { CsvDownloadService } from './services/csv-download-service/csv-download-service';
import { ReportsService } from './services/reports-service/reports-service';
import { buildReportCsv } from './utils/build-report-csv.util';
import { buildReportFileName } from './utils/build-report-file-name.util';
import { buildReportQuery } from './utils/build-report-query.util';
import { findPeriodError } from './utils/find-period-error.util';
import { formatReportPeriod } from './utils/format-report-period.util';

/**
 * The admin's reports (`/admin/reports`, UC-22, BKG-RPT-001): the type, the hotel and a period with
 * no future days build the staff or the hotels report as a table; «Завантажити» saves the same
 * rows as a CSV made here. An empty report says so instead of the table and offers no download. A
 * missing period shows its error and sends nothing; the API's 422 for the period is shown at the
 * period, in words, for as long as the period is the one that was sent.
 */
@Component({
  selector: 'ht-admin-reports-page',
  imports: [
    Button,
    DateRangeField,
    EmptyState,
    ErrorState,
    FormField,
    Icon,
    NgOptimizedImage,
    PageHead,
    PhotoBackdrop,
    Preloader,
    ReportCard,
    ReportForm,
    ReportTable,
    SelectField,
  ],
  templateUrl: './admin-reports-page.html',
  host: { class: 'flex flex-1 flex-col' },
})
export class AdminReportsPage {
  private readonly locale = inject(LOCALE_ID);
  private readonly reports = inject(ReportsService);
  private readonly csv = inject(CsvDownloadService);
  private readonly hotels = this.reports.createHotelOptionsResource();

  protected readonly text = ADMIN_REPORTS_TEXT;
  protected readonly views = ReportView;
  protected readonly typeOptions = REPORT_TYPE_OPTIONS;
  protected readonly submitType = ButtonType.Submit;
  protected readonly primary = ButtonVariant.Primary;
  protected readonly secondary = ButtonVariant.Secondary;
  protected readonly emptyCard = ReportCardVariant.Empty;
  protected readonly backdrop = signal<string | null>(BRAND_CONFIG.profilePhotoSrc);
  /** No future days: the last day to choose is today (the API counts it in each hotel's zone and refuses the rest). */
  protected readonly today = findZoneToday(new Date(), undefined);

  protected readonly model = signal<ReportFormModel>({
    type: ReportKind.Staff,
    hotelId: '',
    period: null,
  });
  /** What was last asked: the period's refusal belongs to it, and «Повторити» asks it again. */
  private readonly asked = signal<ReportQuery | null>(null);
  protected readonly building = new RequestState();
  private readonly built = signal<ReportViewModel | null>(null);
  private readonly builtQuery = signal<ReportQuery | null>(null);

  protected readonly reportForm = form(this.model, path => {
    validate(path.period, ({ value }) => {
      const error = findPeriodError(value(), this.today, this.refusedPeriod());
      return error ? { kind: error.kind, message: error.message } : null;
    });
  });

  protected readonly hotelOptions = computed<readonly SelectOption[]>(() => [
    { value: '', label: ADMIN_REPORTS_TEXT.allHotels },
    ...(this.hotels.hasValue() ? this.hotels.value() : []),
  ]);
  protected readonly hotelsHint = computed(() =>
    this.hotels.error() ? ADMIN_REPORTS_TEXT.hotelsFailed : undefined
  );

  protected readonly view = computed(() => {
    const report = this.built();
    if (this.building.busy()) return ReportView.Busy;
    if (this.building.message() !== null) return ReportView.Error;
    if (report === null) return ReportView.Before;
    return report.empty ? ReportView.NoData : ReportView.Report;
  });
  protected readonly report = computed(
    () => this.built() ?? { type: ReportKind.Staff, empty: true, rows: [] }
  );
  protected readonly title = computed(() => REPORT_TABLE_TEXT[this.report().type].caption);
  protected readonly scopeAndPeriod = computed(() => {
    const query = this.builtQuery();
    if (query === null) return '';
    const scope =
      this.hotelOptions().find(option => option.value === (query.hotelId ?? ''))?.label ??
      ADMIN_REPORTS_TEXT.allHotels;
    return ADMIN_REPORTS_TEXT.scopeAndPeriod(
      scope,
      formatReportPeriod(query.from, query.to, this.locale)
    );
  });

  /** The period the API refused, with the words for the field it named. */
  private readonly refusedPeriod = computed(() => {
    const query = this.asked();
    const fields = this.building.fieldErrors();
    if (query === null || !(Object.hasOwn(fields, 'to') || Object.hasOwn(fields, 'from'))) {
      return null;
    }
    return { from: query.from, to: query.to, field: Object.hasOwn(fields, 'to') ? 'to' : 'from' };
  });

  /** «Побудувати»: asks only when every field is valid. */
  protected build(): void {
    void submitValidForm(this.reportForm, () => {
      const query = buildReportQuery(this.model());
      if (query !== null) this.ask(query);
    });
  }

  /** «Повторити»: the same report again; the form keeps what was entered. */
  protected retry(): void {
    const query = this.asked();
    if (query !== null) this.ask(query);
  }

  protected saveCsv(): void {
    const query = this.builtQuery();
    const report = this.built();
    if (query === null || report === null || report.empty) return;
    const columns = REPORT_TABLE_TEXT[query.type].columns;
    this.csv.save(buildReportFileName(query), buildReportCsv(columns, report.rows));
  }

  /** The brand's photo did not load: no empty frame is left (FE-PERF-05). */
  protected hideBackdrop(): void {
    this.backdrop.set(null);
  }

  private ask(query: ReportQuery): void {
    this.asked.set(query);
    this.built.set(null);
    this.building.run(this.reports.build(query), {
      texts: REPORT_FAILURE_TEXTS,
      done: report => {
        this.builtQuery.set(query);
        this.built.set(report);
      },
    });
  }
}
