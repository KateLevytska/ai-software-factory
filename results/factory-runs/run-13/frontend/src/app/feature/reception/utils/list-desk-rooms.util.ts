import type { DeskRoomOption } from '../models/desk.model';
import type { SelectOption } from '@shared/models/select-option.model';

/** The rooms the filter offers: those of the chosen hotel, or of every hotel while none is chosen. */
export function listDeskRooms(
  rooms: readonly DeskRoomOption[],
  hotelId: string | null
): SelectOption[] {
  return rooms
    .filter(room => hotelId === null || room.hotelId === hotelId)
    .map(({ value, label, group }) => ({ value, label, group }));
}
