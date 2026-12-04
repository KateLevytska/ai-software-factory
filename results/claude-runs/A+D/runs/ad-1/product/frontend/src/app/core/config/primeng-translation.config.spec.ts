import { describe, it, expect } from 'vitest';
import { PRIMENG_TRANSLATION } from './primeng-translation.config';

describe('PRIMENG_TRANSLATION', () => {
  it('says a multi-select’s count in the product’s language', () => {
    expect(PRIMENG_TRANSLATION.selectionMessage).toContain('{0}');
    expect(PRIMENG_TRANSLATION.emptyFilterMessage).toBe('Нічого не знайдено');
  });
});
