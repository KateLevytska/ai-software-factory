import { RoomCategory } from '@shared/api/generated/api-models';

/** The category a value names, or none: an empty choice, or a word that is not one of the API's categories. */
export function toRoomCategory(value: string | null): RoomCategory | null {
  return Object.values<string>(RoomCategory).includes(value ?? '') ? (value as RoomCategory) : null;
}
