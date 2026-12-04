import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { buildHotelDetails } from '../testing/build-hotel-details';
import { toHotelDetails } from './to-hotel-details.util';

const LOCALE = PRODUCT_CONFIG.identity.locale;

describe('toHotelDetails', () => {
  it('F-21 AC-1: tells the score in words, and none for a hotel without reviews @BKG-REV-001', () => {
    expect(toHotelDetails(buildHotelDetails(), LOCALE).score?.valueText).toBe('4,6');
    expect(toHotelDetails(buildHotelDetails({ timeZone: 'Asia/Tokyo' }), LOCALE).timeZone).toBe(
      'Asia/Tokyo'
    );
    expect(
      toHotelDetails(buildHotelDetails({ score: null, reviewCount: null }), LOCALE).score
    ).toBeNull();
  });
});
