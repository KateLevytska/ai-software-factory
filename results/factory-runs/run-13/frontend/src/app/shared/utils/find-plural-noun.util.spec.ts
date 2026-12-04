import { describe, it, expect } from 'vitest';
import type { PluralWords } from '../models/plural-words.model';
import { findPluralNoun } from './find-plural-noun.util';

const GUESTS: PluralWords = {
  zero: 'гостей',
  one: 'гість',
  two: 'гості',
  few: 'гості',
  many: 'гостей',
  other: 'гостя',
};

describe('findPluralNoun', () => {
  it('F-05 AC-2: picks the noun by the plural of the locale', () => {
    expect(findPluralNoun(GUESTS, 1, 'uk-UA')).toBe('гість');
    expect(findPluralNoun(GUESTS, 3, 'uk-UA')).toBe('гості');
    expect(findPluralNoun(GUESTS, 5, 'uk-UA')).toBe('гостей');
    expect(findPluralNoun(GUESTS, 21, 'uk-UA')).toBe('гість');
  });

  it('F-05 AC-2: returns a unit that has no plural as it is', () => {
    expect(findPluralNoun('м²', 25, 'uk-UA')).toBe('м²');
  });
});
