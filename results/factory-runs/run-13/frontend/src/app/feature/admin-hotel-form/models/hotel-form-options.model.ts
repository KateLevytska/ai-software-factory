import type { SelectOption } from '@shared/models/select-option.model';

/** The closed lists of the hotel's form (DEF-FORM-01), each a list to choose from. */
export interface HotelFormOptions {
  readonly countries: readonly SelectOption[];
  readonly stars: readonly SelectOption[];
  readonly timeZones: readonly SelectOption[];
  readonly amenities: readonly SelectOption[];
}
