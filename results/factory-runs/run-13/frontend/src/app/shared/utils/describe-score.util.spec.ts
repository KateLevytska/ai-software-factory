import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { describeScore } from './describe-score.util';

const LOCALE = PRODUCT_CONFIG.identity.locale;

describe('describeScore', () => {
  it('F-21 AC-1: tells the score with one decimal, its word and the reviews in words @BKG-REV-001', () => {
    expect(describeScore(4.6, 128, LOCALE)).toEqual({
      valueText: '4,6',
      word: 'Чудово',
      countText: '128 відгуків',
    });
    expect(describeScore(4, 1, LOCALE)?.valueText).toBe('4,0');
  });

  it('F-21 AC-1: tells nothing while there is no score @BKG-REV-001', () => {
    expect(describeScore(null, null, LOCALE)).toBeNull();
  });
});
