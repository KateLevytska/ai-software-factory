import { RoomInput } from '@shared/api/generated/api-models';
import { RoomFormValue } from '../models/room-form-value.model';

/** Money is sent with two decimals, as the API keeps it. */
const PRICE_DECIMALS = 2;

/** What the save sends: the texts trimmed, the price as a decimal string, the photos in order. */
export function toRoomInput(value: RoomFormValue, photos: readonly string[]): RoomInput {
  const { price, ...fields } = value;
  return {
    ...fields,
    name: value.name.trim(),
    category: value.category.trim(),
    description: value.description.trim(),
    pricePerNight: (price ?? 0).toFixed(PRICE_DECIMALS),
    photos: [...photos],
  };
}
