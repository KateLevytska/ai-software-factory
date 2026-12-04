import { PRODUCT_CONFIG } from '@core/config/product.config';

/** Settings of the front desk, read from the product's variables (FE-STRUCT-11). */
export const RECEPTION_CONFIG = {
  /** A rejection's reason: at most a long text (BKG-DESK-001). */
  reasonMaxLength: PRODUCT_CONFIG.fields.longTextMaxLength,
} as const;
