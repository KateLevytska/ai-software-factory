import type { HotelFormModel } from '../models/hotel-form.model';

/** Whether the form holds exactly what it opened with: the unsaved changes (AC-5) are the opposite. */
export function isSameHotelForm(first: HotelFormModel, second: HotelFormModel): boolean {
  return JSON.stringify(first) === JSON.stringify(second);
}
