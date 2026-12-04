/** A moment as the hotel's clock showed it — never the browser's (BKG-INV-004): «8 груд. 2026 р., 14:32». */
export function formatHotelMoment(isoMoment: string, timeZone: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(isoMoment));
}
