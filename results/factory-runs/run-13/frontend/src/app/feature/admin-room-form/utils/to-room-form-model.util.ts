import type { AdminRoom } from '@shared/api/generated/api-models';
import type { RoomFormModel } from '../models/room-form.model';

/** The values a room's form opens with, from the room the API gave (FE-DATA-03). */
export function toRoomFormModel(room: AdminRoom): RoomFormModel {
  return {
    name: room.name,
    category: room.category,
    roomsCount: room.roomsCount,
    capacity: room.capacity,
    area: room.area,
    pricePerNight: room.pricePerNight.amount,
    description: room.description,
    features: [...room.features],
  };
}
