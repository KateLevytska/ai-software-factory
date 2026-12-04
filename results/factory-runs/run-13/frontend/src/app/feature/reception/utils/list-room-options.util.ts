import type { RoomOfferViewModel } from '@shared/models/room-offers.model';
import type { SelectOption } from '@shared/models/select-option.model';
import { NEW_BOOKING_TEXT } from '../models/new-booking.constants';

/** The free rooms as the select lists them, in the API's order, each with its price per night (the field's value names the room and its price). */
export function listRoomOptions(offers: readonly RoomOfferViewModel[]): SelectOption[] {
  return offers.map(offer => ({
    value: offer.id,
    label: NEW_BOOKING_TEXT.roomOption(offer.name, offer.nightText),
  }));
}
