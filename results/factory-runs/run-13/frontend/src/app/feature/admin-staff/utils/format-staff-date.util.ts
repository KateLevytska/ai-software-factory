/** A moment the API gives (ISO 8601) as the table shows its day in the locale: «02.12.2026». */
export function formatStaffDate(isoDateTime: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(isoDateTime));
}
