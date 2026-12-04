import { PRODUCT_CONFIG } from '@core/config/product.config';

const { stay } = PRODUCT_CONFIG.domain;

/** The booking rules of the stay search (BKG-INV-003/004): the product's variables, the hotel's zone. */
export const STAY_RULES = {
  timeZone: 'Europe/Kyiv',
  maxAdvanceDays: stay.windowDays,
  maxNights: stay.maxNights,
  minGuests: stay.guestsMin,
  maxGuests: stay.guestsMax,
} as const;
