import type { AppError } from '@core/errors/app-error.model';
import { describeFormRefusals } from '@shared/validators/describe-form-refusals.util';
import { HOTEL_FORM_TEXT } from '../models/hotel-form.constants';
import type { HotelFormModel, HotelFormRefusals } from '../models/hotel-form.model';
import { readSentValue } from './read-sent-value.util';

/**
 * The fields of the form the server refused (FE-ERR-03), each with the value that was sent and the
 * app's own words for that field (DEF-FLD-09). A field the form does not have gives none, so a
 * failure the fields do not explain is said by the page instead.
 */
export function describeHotelRefusals(
  error: AppError | null,
  sent: HotelFormModel | null
): HotelFormRefusals {
  return describeFormRefusals(
    error,
    HOTEL_FORM_TEXT.refused,
    sent === null ? null : field => readSentValue(sent, field)
  );
}
