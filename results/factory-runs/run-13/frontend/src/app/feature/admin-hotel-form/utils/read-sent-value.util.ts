import type { HotelFormField } from '../models/hotel-form-field.enum';
import type { HotelFormModel } from '../models/hotel-form.model';

/** The value of a field as the form sent it, in one string to compare with what it holds later. */
export function readSentValue(model: HotelFormModel, field: HotelFormField): string {
  const value = model[field];
  return Array.isArray(value) ? value.join(',') : String(value ?? '');
}
