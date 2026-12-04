import { countStayNights } from './count-stay-nights.util';
import { toIsoDate } from './to-iso-date.util';

/**
 * The calendar's draft after a day is pressed (DEF-UI-13): the chosen check-in pressed again leaves no
 * choice, a check-out past the longest stay starts the choice over from that day, anything else stays.
 */
export function chooseDraftAfterPick(draft: Date[] | null, maxNights: number): Date[] | null {
  const [checkIn, checkOut] = draft ?? [];
  if (!checkIn || !checkOut) return draft;
  const nights = countStayNights({ checkIn: toIsoDate(checkIn), checkOut: toIsoDate(checkOut) });
  if (nights <= 0) return null;
  return nights > maxNights ? [checkOut] : draft;
}
