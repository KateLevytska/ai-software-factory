import { CALENDAR_CONFIG } from '../config/calendar.config';
import { StayRange } from '../models/stay-range.model';

/** Nights of a stay: calendar days between check-in and check-out, the same in every time zone. */
export function countStayNights(stay: StayRange): number {
  const [checkIn, checkOut] = [stay.checkIn, stay.checkOut].map(day =>
    Date.parse(`${day}T00:00:00Z`)
  );
  return Math.round(((checkOut ?? 0) - (checkIn ?? 0)) / CALENDAR_CONFIG.dayMs);
}
