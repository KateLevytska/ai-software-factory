import { PRODUCT_CONFIG } from '@core/config/product.config';
import type { ServerRefusal } from '@shared/validators/validate-server-refusal.validator';
import type { HotelFormField } from './hotel-form-field.enum';

/** What the hotel's form holds; a closed choice is `null` until the person picks one (DEF-FORM-01). */
export interface HotelFormModel {
  readonly name: string;
  readonly city: string;
  readonly country: string | null;
  /** The number of stars as the choice holds it: «1» … «5». */
  readonly stars: string | null;
  readonly description: string;
  readonly timeZone: string | null;
  /** HH:MM; the form starts with `domain.stay.checkInTime`. */
  readonly checkInTime: string;
  readonly mapLink: string;
  amenities: string[];
  receptionistIds: string[];
}

/** A new hotel's form: empty, no time zone chosen, the check-in time of the product's default. */
export const EMPTY_HOTEL_FORM: HotelFormModel = {
  name: '',
  city: '',
  country: null,
  stars: null,
  description: '',
  timeZone: null,
  checkInTime: PRODUCT_CONFIG.domain.stay.checkInTime,
  mapLink: '',
  amenities: [],
  receptionistIds: [],
};

/** The fields the server refused, each with the value that was sent and the app's own words (FE-ERR-03). */
export type HotelFormRefusals = Partial<Record<HotelFormField, ServerRefusal>>;
