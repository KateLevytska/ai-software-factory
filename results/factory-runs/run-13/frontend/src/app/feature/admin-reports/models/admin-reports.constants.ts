import { HttpStatusCode } from '@angular/common/http';
import type { FailureTexts } from '@core/errors/failure-texts.model';
import { LAYOUT_TEXT } from '@core/layout/layout.constants';
import { COMMON_TEXT } from '@shared/models/common-text.constants';
import type { SelectOption } from '@shared/models/select-option.model';
import { ReportKind } from '@shared/models/report-kind.enum';

/** User-facing text of the reports page (FE-TEXT-01), in the language of `identity.locale`. */
export const ADMIN_REPORTS_TEXT = {
  title: LAYOUT_TEXT.adminReports,
  lead: 'Оберіть тип звіту, готель і період, а потім збережіть звіт як CSV',
  type: 'Тип звіту',
  hotel: COMMON_TEXT.hotel,
  period: 'Період',
  periodPlaceholder: 'Період звіту',
  allHotels: COMMON_TEXT.allHotels,
  build: 'Побудувати',
  building: 'Будуємо',
  buildingLabel: 'Звіт будується',
  download: 'Завантажити',
  downloadLabel: 'Завантажити звіт як CSV',
  beforeTitle: 'Звіт ще не побудовано',
  beforeHint: 'Оберіть тип, готель і період та натисніть «Побудувати».',
  noDataHint: 'За цей період немає бронювань і дій. Змініть період або готель.',
  errorTitle: 'Не вдалося побудувати звіт',
  retry: COMMON_TEXT.retry,
  hotelsFailed: 'Не вдалося завантажити готелі — оновіть сторінку, щоб обрати один',
  periodRequired: 'Оберіть період звіту',
  periodFuture: 'Період не може закінчуватися пізніше за сьогодні',
  periodOrder: 'Дата початку не може бути пізніше за дату завершення',
  hotelGone: 'Цього готелю вже немає — оберіть інший і побудуйте звіт ще раз.',
  forbidden: 'Звіти доступні лише адміністратору.',
  scopeAndPeriod: (scope: string, period: string): string => `${scope} · ${period}`,
} as const;

/** The type field's closed list (DEF-FORM-01). */
export const REPORT_TYPE_OPTIONS: readonly SelectOption[] = [
  { value: ReportKind.Staff, label: LAYOUT_TEXT.adminStaff },
  { value: ReportKind.Hotels, label: COMMON_TEXT.hotels },
];

/** What the person reads when the report could not be built, by what failed (FE-ERR-05). */
export const REPORT_FAILURE_TEXTS: FailureTexts = {
  byStatus: {
    [HttpStatusCode.Forbidden]: ADMIN_REPORTS_TEXT.forbidden,
    [HttpStatusCode.NotFound]: ADMIN_REPORTS_TEXT.hotelGone,
  },
  fallback: COMMON_TEXT.checkConnection,
};

/** The text of the hotel field's all-hotels choice and the file of a CSV. */
export const REPORT_FILE = { extension: '.csv', mimeType: 'text/csv;charset=utf-8' } as const;
