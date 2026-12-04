import type { RoomFormModel } from '../models/room-form.model';

/** Whether the form holds exactly what it opened with: the unsaved changes (AC-3) are the opposite. */
export function isSameRoomForm(first: RoomFormModel, second: RoomFormModel): boolean {
  return JSON.stringify(first) === JSON.stringify(second);
}
