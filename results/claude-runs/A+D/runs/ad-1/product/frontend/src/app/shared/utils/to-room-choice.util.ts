import { RoomOffer } from '@shared/api/generated/api-models';
import { ChoiceOption } from '@shared/models/stay-change.model';
import { formatPrice } from './format-price.util';

/** A free room as a choice of a booking form: its name, category and the price of the stay. */
export function toRoomChoice(room: RoomOffer): ChoiceOption {
  return {
    label: `${room.name} · ${room.category} · ${formatPrice(room.totalPrice, room.currency)}`,
    value: room.roomId,
  };
}
