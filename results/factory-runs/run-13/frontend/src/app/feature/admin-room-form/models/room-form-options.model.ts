import type { SelectOption } from '@shared/models/select-option.model';

/** The closed lists of the room's form (DEF-FORM-01), each a list to choose from. */
export interface RoomFormOptions {
  readonly categories: readonly SelectOption[];
  readonly features: readonly SelectOption[];
}
