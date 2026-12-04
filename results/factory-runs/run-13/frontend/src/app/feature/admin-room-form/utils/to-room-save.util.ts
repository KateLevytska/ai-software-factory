import type { RoomCategory, RoomSave } from '@shared/api/generated/api-models';
import type { RoomFormModel } from '../models/room-form.model';

/** The request that saves the form's fields and its photos together (`photoIds` in order, the first is the cover). A form that reached it has its closed choices made and its numbers typed. */
export function toRoomSave(model: RoomFormModel, photoIds: readonly string[]): RoomSave {
  return {
    name: model.name.trim(),
    category: model.category as RoomCategory,
    roomsCount: model.roomsCount ?? 0,
    capacity: model.capacity ?? 0,
    area: model.area ?? 0,
    features: [...model.features],
    description: model.description.trim(),
    pricePerNight: model.pricePerNight ?? 0,
    photoIds: [...photoIds],
  };
}
