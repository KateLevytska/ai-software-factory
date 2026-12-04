import { HttpStatusCode } from '@angular/common/http';
import { UserRole } from '@core/auth/user-role.enum';
import { RuleId } from '@core/config/rule-id.enum';
import { ROLE_LABELS } from '@core/layout/layout.constants';
import { FailureTexts } from '@core/errors/failure-texts.model';
import { DataColumn } from '@shared/models/data-column.model';
import { DataTableTexts } from '@shared/models/data-table-texts.model';
import { DateRangeTexts } from '@shared/models/date-range-texts.model';
import { COMMON_TEXT, FIELD_TEXT } from '@shared/models/field-texts.constants';
import { PluralForms, choosePlural } from '@shared/utils/choose-plural.util';
import { formatPeriod } from '@shared/utils/format-period.util';
import { STAY_FIELD_TEXT } from '@shared/models/stay-texts.constants';
import { STAY_CHANGE_TEXT } from '@shared/ui/stay-change-dialog/stay-change-dialog.constants';
import { ReportType } from './report-type.enum';

const DAY_FORMS: PluralForms = { one: 'день', few: 'дні', many: 'днів' };

/** User-facing text of the reports page (FE-TEXT-01). */
export const ADMIN_REPORTS_TEXT = {
  title: COMMON_TEXT.reports,
  lead: 'Оберіть готель, звіт і період — дні до сьогодні включно.',
  hotel: STAY_CHANGE_TEXT.hotel,
  allHotels: COMMON_TEXT.allHotels,
  type: 'Звіт',
  build: 'Сформувати',
  heading: (type: string, period: string) => `${type} · ${period}`,
  noData: 'Немає даних для показу: за цей період не було ні бронювань, ні дій.',
  download: COMMON_TEXT.downloadCsv,
  later: 'PDF і Excel з’являться пізніше: їх формуватиме сервер.',
  loading: 'Формуємо звіт',
  failures: {
    fallback: 'Не вдалося сформувати звіт. Спробуйте ще раз.',
    byRule: { [RuleId.BkgRpt001]: 'Звіт охоплює лише дні до сьогодні включно.' },
    byStatus: {
      [HttpStatusCode.UnprocessableEntity]: 'Звіт охоплює лише дні до сьогодні включно.',
    },
  } as FailureTexts,
} as const;

export const REPORT_TYPE_LABELS: Readonly<Record<ReportType, string>> = {
  [ReportType.Hotels]: 'Готелі: бронювання, ночі, дохід',
  [ReportType.Staff]: 'Персонал: дії рецепції',
};

/** The period's field: days up to today, both ends counted. */
export const REPORT_PERIOD_TEXT: DateRangeTexts = {
  ...STAY_FIELD_TEXT,
  checkIn: 'Від',
  checkOut: 'До',
  summary: (period, nights) =>
    `${formatPeriod(period.checkIn, period.checkOut)} · ${choosePlural(nights + 1, DAY_FORMS)}`,
  pickBoth: 'Оберіть початок і кінець',
  calendarLabel: 'Період звіту',
};

export const REPORT_COLUMNS: Readonly<Record<ReportType, readonly DataColumn[]>> = {
  [ReportType.Hotels]: [
    { field: 'hotel', header: STAY_CHANGE_TEXT.hotel },
    { field: 'city', header: STAY_CHANGE_TEXT.city },
    { field: 'bookings', header: COMMON_TEXT.bookings },
    { field: 'nights', header: 'Ночей' },
    { field: 'revenue', header: 'Дохід' },
    { field: 'rating', header: 'Середня оцінка' },
  ],
  [ReportType.Staff]: [
    { field: 'receptionist', header: ROLE_LABELS[UserRole.Receptionist] },
    { field: 'email', header: FIELD_TEXT.email },
    { field: 'hotel', header: STAY_CHANGE_TEXT.hotel },
    { field: 'confirmed', header: 'Підтвердив' },
    { field: 'rejected', header: 'Відхилив' },
    { field: 'callRequested', header: 'Попросив дзвінок' },
    { field: 'createdForGuests', header: 'Створив для гостей' },
  ],
};

export const REPORT_TABLE_TEXT: DataTableTexts = {
  search: 'Пошук у звіті',
  statusFilter: '',
  selected: () => '',
  clearSelection: '',
  empty: COMMON_TEXT.nothingFound,
  downloadCsv: ADMIN_REPORTS_TEXT.download,
};
