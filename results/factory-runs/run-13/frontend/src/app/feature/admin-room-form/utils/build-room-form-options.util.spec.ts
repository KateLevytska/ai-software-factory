import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { buildRoomFormOptions } from './build-room-form-options.util';

describe('buildRoomFormOptions', () => {
  it('F-35 AC-2: offers the categories in words and exactly the features of domain.roomFeatures with their icons', () => {
    const options = buildRoomFormOptions();

    expect(options.categories.map(option => option.label)).toEqual([
      'Одномісний',
      'Двомісний',
      'Люкс',
    ]);
    expect(options.features.map(option => option.value)).toEqual([
      ...PRODUCT_CONFIG.domain.roomFeatures,
    ]);
    expect(options.features.find(option => option.value === 'balcony')).toMatchObject({
      label: 'Балкон',
    });
    expect(options.features.every(option => option.icon !== undefined)).toBe(true);
  });
});
