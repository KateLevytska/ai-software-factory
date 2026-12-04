import { maxLength, required, validate, type SchemaPathTree } from '@angular/forms/signals';
import { validateServerRefusal } from '@shared/validators/validate-server-refusal.validator';
import { ADMIN_HOTEL_FORM_CONFIG } from '../admin-hotel-form.config';
import { HotelFormField } from '../models/hotel-form-field.enum';
import { HOTEL_FORM_TEXT } from '../models/hotel-form.constants';
import type { HotelFormModel, HotelFormRefusals } from '../models/hotel-form.model';

const { shortTextMaxLength, descriptionMaxLength, checkInTimePattern } = ADMIN_HOTEL_FORM_CONFIG;

/** Checks the hotel's form before anything is sent (DEF-FLD-07, DEF-FLD-09) and shows what the server refused at its field until it changes (FE-ERR-03). */
export function validateHotelForm(
  path: SchemaPathTree<HotelFormModel>,
  refusals: () => HotelFormRefusals
): void {
  const findRefusal = (field: HotelFormField) => () => refusals()[field] ?? null;
  for (const [field, message] of [
    [path.name, HOTEL_FORM_TEXT.nameRequired],
    [path.city, HOTEL_FORM_TEXT.cityRequired],
    [path.mapLink, HOTEL_FORM_TEXT.mapLinkRequired],
  ] as const) {
    required(field, { message });
    validate(field, ({ value }) =>
      value() !== '' && value().trim() === '' ? { kind: 'required', message } : null
    );
  }
  maxLength(path.name, shortTextMaxLength, {
    message: HOTEL_FORM_TEXT.tooLong(shortTextMaxLength),
  });
  maxLength(path.city, shortTextMaxLength, {
    message: HOTEL_FORM_TEXT.tooLong(shortTextMaxLength),
  });
  maxLength(path.description, descriptionMaxLength, {
    message: HOTEL_FORM_TEXT.tooLong(descriptionMaxLength),
  });
  required(path.country, { message: HOTEL_FORM_TEXT.countryRequired });
  required(path.stars, { message: HOTEL_FORM_TEXT.starsRequired });
  required(path.timeZone, { message: HOTEL_FORM_TEXT.timeZoneRequired });
  validate(path.checkInTime, ({ value }) =>
    checkInTimePattern.test(value())
      ? null
      : { kind: 'checkInTime', message: HOTEL_FORM_TEXT.arrivalInvalid }
  );
  validateServerRefusal(path.name, findRefusal(HotelFormField.Name));
  validateServerRefusal(path.city, findRefusal(HotelFormField.City));
  validateServerRefusal(path.country, findRefusal(HotelFormField.Country));
  validateServerRefusal(path.stars, findRefusal(HotelFormField.Stars));
  validateServerRefusal(path.description, findRefusal(HotelFormField.Description));
  validateServerRefusal(path.timeZone, findRefusal(HotelFormField.TimeZone));
  validateServerRefusal(path.checkInTime, findRefusal(HotelFormField.CheckInTime));
  validateServerRefusal(path.mapLink, findRefusal(HotelFormField.MapLink));
  validateServerRefusal(path.amenities, findRefusal(HotelFormField.Amenities));
  validateServerRefusal(path.receptionistIds, findRefusal(HotelFormField.ReceptionistIds));
}
