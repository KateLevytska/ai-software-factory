import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { EMPTY_DESK_CRITERIA } from './desk-defaults.constants';

describe('EMPTY_DESK_CRITERIA', () => {
  it("F-29 AC-2: starts with the product's default period: none lists every booking", () => {
    expect(PRODUCT_CONFIG.domain.desk.defaultPeriod).toBe('none');
    expect(EMPTY_DESK_CRITERIA.stay).toBeNull();
    expect(EMPTY_DESK_CRITERIA.page).toBe(1);
  });
});
