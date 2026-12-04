import { fromIsoDate } from '@shared/utils/from-iso-date.util';

/** A day of a stay with its year, «10 груд. 2026 р.»: the date is the hotel's own, so no zone shifts it. */
export function formatStayDay(isoDate: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(fromIsoDate(isoDate));
}
