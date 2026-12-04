import type { DeskHotelList } from '@shared/api/generated/api-models';
import type { DeskHotelsViewModel } from '../models/desk.model';

/**
 * The hotels the receptionist serves as the filter offers them: the hotels by name, and every room
 * with its hotel — under the hotel's name as a heading when there are several hotels, flat when
 * there is one (BKG-DESK-001).
 */
export function toDeskHotels(list: DeskHotelList): DeskHotelsViewModel {
  const several = list.items.length > 1;
  return {
    hotelOptions: list.items.map(hotel => ({
      value: hotel.id,
      label: hotel.name,
      timeZone: hotel.timeZone,
    })),
    roomOptions: list.items.flatMap(hotel =>
      hotel.rooms.map(room => ({
        value: room.id,
        label: room.name,
        hotelId: hotel.id,
        ...(several ? { group: hotel.name } : {}),
      }))
    ),
  };
}
