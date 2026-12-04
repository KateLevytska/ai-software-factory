import type { AdminHotelPage } from '@shared/api/generated/api-models';
import type { SelectOption } from '@shared/models/select-option.model';

/** The hotels of the admin's list as the choices of the hotel field: the id the form holds, the name a person reads. */
export function toStaffHotelOptions(page: AdminHotelPage): readonly SelectOption[] {
  return page.items.map(hotel => ({ value: hotel.id, label: hotel.name }));
}
