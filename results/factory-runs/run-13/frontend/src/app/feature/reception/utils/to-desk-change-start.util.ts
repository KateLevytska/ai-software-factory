import { DeskAction, type DeskBooking } from '@shared/api/generated/api-models';
import type { BookingChangeStart } from '@shared/models/booking-change.model';
import { formatFullName } from '@shared/utils/format-full-name.util';
import { formatStayRange } from '@shared/utils/format-stay-range.util';
import { toChangeStart } from '@shared/utils/to-change-start.util';
import { buildDeskChangeLead } from '../models/reception-change.constants';

/**
 * The desk's booking as its change form opens it (BKG-LC-002, BKG-DESK-001): every step holds the
 * booking's own value, the form may be used while the API still offers `CHANGE`, and the lead names
 * the guest.
 */
export function toDeskChangeStart(booking: DeskBooking, locale: string): BookingChangeStart {
  const start = toChangeStart(booking, booking.actions.includes(DeskAction.Change), locale);
  const dates = formatStayRange(booking.checkIn, booking.checkOut, locale);
  return {
    ...start,
    lead: buildDeskChangeLead(formatFullName(booking.guest), booking.hotel.name, dates),
  };
}
