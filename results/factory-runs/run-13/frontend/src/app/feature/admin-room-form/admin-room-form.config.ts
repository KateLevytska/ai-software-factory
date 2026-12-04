import { PRODUCT_CONFIG } from '@core/config/product.config';

/** Settings of the room's form: the limits of its fields (BKG-RES-003, BKG-INV-002). */
export const ADMIN_ROOM_FORM_CONFIG = {
  shortTextMaxLength: PRODUCT_CONFIG.fields.shortTextMaxLength,
  descriptionMaxLength: PRODUCT_CONFIG.domain.resources.unitDescriptionMaxLength,
  /** The smallest number of rooms and of guests a room has. */
  countMin: 1,
  /** Area and price take at most two decimals (the contract's `area` and `pricePerNight`). */
  fractionDigits: 2,
} as const;
