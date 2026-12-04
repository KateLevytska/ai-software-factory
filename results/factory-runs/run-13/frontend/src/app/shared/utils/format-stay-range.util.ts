import { formatShownDate } from './format-shown-date.util';

/** A stay or a period as a card and a count say it: «10 груд. – 13 груд.». */
export function formatStayRange(checkIn: string, checkOut: string, locale: string): string {
  return `${formatShownDate(checkIn, locale)} – ${formatShownDate(checkOut, locale)}`;
}
