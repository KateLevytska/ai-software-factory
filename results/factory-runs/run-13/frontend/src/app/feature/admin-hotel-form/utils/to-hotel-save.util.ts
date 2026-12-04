import type { Amenity, HotelSave } from '@shared/api/generated/api-models';
import type { HotelFormModel } from '../models/hotel-form.model';

/** The request that saves the form's fields and its photos together (`photoIds` in order, the first is the cover). A form that reached it has its closed choices made. */
export function toHotelSave(model: HotelFormModel, photoIds: readonly string[]): HotelSave {
  return {
    name: model.name.trim(),
    city: model.city.trim(),
    country: model.country ?? '',
    stars: Number(model.stars),
    description: model.description.trim(),
    amenities: model.amenities as Amenity[],
    timeZone: model.timeZone ?? '',
    checkInTime: model.checkInTime,
    mapLink: model.mapLink.trim(),
    receptionistIds: [...model.receptionistIds],
    photoIds: [...photoIds],
  };
}
