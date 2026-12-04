import { BookingStatus, DeskBooking } from '@shared/api/generated/api-models';
import { DeskAction } from '../models/desk-action.enum';

/** A card's actions: the buttons at its foot and the ones of its "⋯" menu. */
export interface DeskActionSet {
  readonly buttons: readonly DeskAction[];
  readonly menu: readonly DeskAction[];
}

/** The decisions a state allows (BKG-LC-001): a confirmed booking is never rejected. */
const DECISIONS: Partial<Record<BookingStatus, DeskActionSet>> = {
  [BookingStatus.Requested]: {
    buttons: [DeskAction.Confirm],
    menu: [DeskAction.Reject, DeskAction.RequestCall],
  },
  [BookingStatus.NeedsCall]: { buttons: [DeskAction.Confirm], menu: [DeskAction.Reject] },
};

/** The states the front desk may change or cancel while the window of BKG-LC-002 is open. */
const CHANGEABLE: readonly BookingStatus[] = [BookingStatus.Confirmed, BookingStatus.NeedsCall];

/** What the front desk may do with a booking in its state (BKG-DESK-001, booking-status-display). */
export function listDeskActions(booking: DeskBooking): DeskActionSet {
  const decisions = DECISIONS[booking.status] ?? { buttons: [], menu: [] };
  const changes =
    booking.canChange && CHANGEABLE.includes(booking.status)
      ? [DeskAction.Cancel, DeskAction.Change]
      : [];
  return { buttons: [...changes, ...decisions.buttons], menu: decisions.menu };
}
