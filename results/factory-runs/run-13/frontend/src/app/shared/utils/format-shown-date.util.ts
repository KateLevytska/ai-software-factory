import { fromIsoDate } from './from-iso-date.util';

/** YYYY-MM-DD as a field shows a day in the locale: the day and the short month, «10 груд.». */
export function formatShownDate(isoDate: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(
    fromIsoDate(isoDate)
  );
}
