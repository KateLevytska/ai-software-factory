import { fromIsoDate } from '@shared/utils/from-iso-date.util';

/** The period of a report as its card says it: «01.11.2026 – 30.11.2026», in the locale's own digits and order. */
export function formatReportPeriod(from: string, to: string, locale: string): string {
  const format = new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  return `${format.format(fromIsoDate(from))} – ${format.format(fromIsoDate(to))}`;
}
