import { RoomCategory } from '@shared/api/generated/api-models';

/** The word of each category of a room (FE-TEXT-01, FE-CQ-02), in the language of `identity.locale`. */
export const CATEGORY_TEXT: Record<RoomCategory, string> = {
  [RoomCategory.Single]: 'Одномісний',
  [RoomCategory.Double]: 'Двомісний',
  [RoomCategory.Suite]: 'Люкс',
};
