import { PRODUCT_CONFIG } from '@core/config/product.config';
import { FieldLabels } from './field-labels.enum';

/** The product's choice for the labels of its fields (DEF-DS-04); visible when unknown. */
export function readFieldLabels(): FieldLabels {
  const chosen: string = PRODUCT_CONFIG.brand.fieldLabels;
  return Object.values(FieldLabels).find(labels => labels === chosen) ?? FieldLabels.Visible;
}
