import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { GUEST_WORDS } from '@shared/models/guest-words.constants';
import { NO_BREAK_SPACE } from '@shared/models/typography.constants';
import { formatCount } from './format-count.util';

const LOCALE = PRODUCT_CONFIG.identity.locale;

describe('formatCount', () => {
  it('F-22 AC-1: joins the number and the noun of its plural with a no-break space', () => {
    expect(formatCount(1, GUEST_WORDS, LOCALE)).toBe(`1${NO_BREAK_SPACE}гість`);
    expect(formatCount(2, GUEST_WORDS, LOCALE)).toBe(`2${NO_BREAK_SPACE}гості`);
    expect(formatCount(5, GUEST_WORDS, LOCALE)).toBe(`5${NO_BREAK_SPACE}гостей`);
  });

  it('F-22 AC-1: a unit given as one text never changes with the number', () => {
    expect(formatCount(22, 'м²', LOCALE)).toBe(`22${NO_BREAK_SPACE}м²`);
  });
});
