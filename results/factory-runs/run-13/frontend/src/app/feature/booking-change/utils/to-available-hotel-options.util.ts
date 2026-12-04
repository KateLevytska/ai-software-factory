import type { HotelOptionPage } from '@shared/api/generated/api-models';
import type { SelectOption } from '@shared/models/select-option.model';

/** The hotels of a city with a room free for the stay as the third step's choice lists them, in the API's order (UC-9). */
export function toAvailableHotelOptions(page: HotelOptionPage): SelectOption[] {
  return page.items.map(hotel => ({ value: hotel.id, label: hotel.name }));
}
