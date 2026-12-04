/** The words of the admin's reports page `/admin/reports` (docs/design/screens/admin-reports.md → Text). */
export const REPORTS_TEXT = {
  heading: 'Звіти',
  typeLabel: 'Тип звіту',
  typeStaff: 'Співробітники',
  typeHotels: 'Готелі',
  hotelLabel: 'Готель',
  allHotels: 'Усі готелі',
  periodLabel: 'Період',
  build: 'Побудувати',
  building: 'Будуємо',
  download: 'Завантажити звіт як CSV',
  beforeTitle: 'Звіт ще не побудовано',
  periodRequired: 'Оберіть період звіту',
  futurePeriod: 'Період не може закінчуватися пізніше за сьогодні',
  staffTitle: 'Звіт про співробітників',
  hotelsTitle: 'Звіт про готелі',
  noDataTitle: 'Немає даних',
  noDataHint: 'За цей період немає бронювань і дій. Змініть період або готель.',
  errorTitle: 'Не вдалося побудувати звіт',
  retry: 'Повторити',
  noRating: '—',
} as const;

/** The columns of the staff report, in the order the page shows them. */
export const STAFF_COLUMNS = [
  'Рецепціоніст',
  'Підтверджено',
  'Відхилено',
  'Попросили зателефонувати',
  'Створено',
] as const;

/** The columns of the hotels report, in the order the page shows them. */
export const HOTELS_COLUMNS = ['Готель', 'Бронювання', 'Ночі', 'Виторг', 'Середня оцінка'] as const;

/** The path of the API's two reports, which the page reads. */
export const REPORTS_API_PATH = '/admin/reports/';

/** The status the failed read of a report is answered with in a test. */
export const REPORT_FAILURE_STATUS = 500;

/** An ISO day as the report's period line writes it: `01.12.2026`. */
function formatReportDay(isoDay: string): string {
  const [year, month, day] = isoDay.split('-');
  return `${day}.${month}.${year}`;
}

/** The line under the report's title: «Усі готелі · 01.11.2026 – 30.11.2026». */
export function buildScopeLine(scope: string, period: { from: string; to: string }): string {
  return `${scope} · ${formatReportDay(period.from)} – ${formatReportDay(period.to)}`;
}
