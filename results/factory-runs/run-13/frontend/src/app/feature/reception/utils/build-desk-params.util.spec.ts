import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { EMPTY_DESK_CRITERIA } from '../models/desk-defaults.constants';
import { buildDeskParams } from './build-desk-params.util';

describe('buildDeskParams', () => {
  it("F-29 AC-1: counts the page from 0 and asks the product's page size", () => {
    expect(buildDeskParams({ ...EMPTY_DESK_CRITERIA, page: 3 })).toEqual({
      page: 2,
      size: PRODUCT_CONFIG.domain.pages.desk,
    });
  });
});
