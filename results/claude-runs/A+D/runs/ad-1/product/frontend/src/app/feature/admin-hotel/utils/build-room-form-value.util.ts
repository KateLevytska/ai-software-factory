import { PRODUCT_CONFIG } from '@core/config/product.config';
import { AdminRoom } from '@shared/api/generated/api-models';
import { RoomFormValue } from '../models/room-form-value.model';

/** A new room: one room for the fewest guests, nothing else typed yet. */
const NEW_ROOM: RoomFormValue = {
  name: '',
  category: '',
  rooms: 1,
  capacity: PRODUCT_CONFIG.domain.stay.guestsMin,
  size: 1,
  features: [],
  description: '',
  price: null,
};

/** A changed room's form opens with its values; a new one's is empty. */
export function buildRoomFormValue(room: AdminRoom | null): RoomFormValue {
  if (!room) return { ...NEW_ROOM, features: [] };
  const { name, category, rooms, capacity, size, description } = room;
  return {
    name,
    category,
    rooms,
    capacity,
    size,
    features: [...room.features],
    description,
    price: Number(room.pricePerNight),
  };
}
