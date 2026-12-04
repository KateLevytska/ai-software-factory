import { DeskBooking, GuestKind } from '@shared/api/generated/api-models';
import { GUEST_FORMS, NIGHT_FORMS } from '@shared/models/stay-texts.constants';
import { choosePlural } from '@shared/utils/choose-plural.util';
import { formatPeriod } from '@shared/utils/format-period.util';
import { DeskAction } from '../models/desk-action.enum';
import { DeskActionView, DeskCardView } from '../models/desk-card.model';
import { DESK_ACTION_TEXT, DESK_CARD_TEXT } from '../models/reception.constants';
import { listDeskActions } from './list-desk-actions.util';

/** The main action is filled; Cancel takes the danger look; the rest are outlined. */
const toActionView = (action: DeskAction): DeskActionView => ({
  action,
  label: DESK_ACTION_TEXT[action].label,
  outlined: action !== DeskAction.Confirm,
  danger: action === DeskAction.Cancel,
});

const GUEST_LINE: Readonly<Record<GuestKind, (name: string) => string>> = {
  [GuestKind.Customer]: DESK_CARD_TEXT.customer,
  [GuestKind.Visitor]: DESK_CARD_TEXT.visitor,
};

/**
 * A booking's card (tpl-record-grid): the period with its nights, the hotel when the staff member
 * serves several, the room, the guests, whom it is for — the guest's phone (a visitor's, or the
 * customer's from the profile) on a line of its own — and the actions its state allows.
 */
export function buildDeskCard(booking: DeskBooking, severalHotels: boolean): DeskCardView {
  const { guest } = booking;
  const name = [guest.firstName, guest.lastName].filter(Boolean).join(' ');
  const { buttons, menu } = listDeskActions(booking);
  return {
    booking,
    heading: `${formatPeriod(booking.checkIn, booking.checkOut)} · ${choosePlural(booking.nights, NIGHT_FORMS)}`,
    hotel: severalHotels ? booking.hotelName : null,
    room: `${booking.roomName} · ${booking.roomCategory}`,
    guests: choosePlural(booking.guests, GUEST_FORMS),
    guest: GUEST_LINE[guest.kind](name),
    phone: guest.phone,
    phoneHref: guest.phone && `tel:${guest.phone}`,
    actions: buttons.map(toActionView),
    menu: menu.map(toActionView),
  };
}
