import { describe, expect, it } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { FieldLabels } from './field-labels.enum';
import { readFieldLabels } from './read-field-labels.util';

describe('readFieldLabels', () => {
  it("returns the product's choice", () => {
    expect(readFieldLabels()).toBe(PRODUCT_CONFIG.brand.fieldLabels);
    expect(Object.values(FieldLabels)).toContain(readFieldLabels());
  });
});
