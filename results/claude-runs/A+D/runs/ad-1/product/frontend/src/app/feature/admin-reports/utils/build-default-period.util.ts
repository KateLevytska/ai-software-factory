import { StayRange } from '@shared/models/stay-range.model';
import { toIsoDate } from '@shared/utils/to-iso-date.util';

/** A report opens on the last four weeks, ending today. */
const DEFAULT_DAYS = 27;

/** The period a report opens on: today and the days before it, today included. */
export function buildDefaultPeriod(today: Date): StayRange {
  const from = new Date(today.getFullYear(), today.getMonth(), today.getDate() - DEFAULT_DAYS);
  return { checkIn: toIsoDate(from), checkOut: toIsoDate(today) };
}
