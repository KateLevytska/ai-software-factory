import type { StaySummaryViewModel } from '@shared/models/stay-summary.model';
import { GUEST_WORDS } from '@shared/models/guest-words.constants';
import { formatCount } from '@shared/utils/format-count.util';
import { fromIsoDate } from '@shared/utils/from-iso-date.util';
import type { RoomSelection } from '../models/rooms.model';

/** A day as the summary tells it: the day, the month and the year in the locale. */
function formatStayDate(isoDate: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(fromIsoDate(isoDate));
}

/**
 * The stay of an opened room in words (BKG-RES-001): the days of the search, the hotel's check-in
 * time, the guests, and the prices the offer already carries — never recomputed on the client.
 */
export function toStaySummary(
  selection: RoomSelection,
  checkInTime: string,
  locale: string
): StaySummaryViewModel {
  const { room, stay, guests } = selection;
  return {
    checkIn: formatStayDate(stay.checkIn, locale),
    checkInTime,
    checkOut: formatStayDate(stay.checkOut, locale),
    guests: formatCount(guests, GUEST_WORDS, locale),
    pricePerNight: room.nightText,
    nights: room.nightsText,
    total: room.stayText,
  };
}
