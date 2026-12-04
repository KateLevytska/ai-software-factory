import { describe, it, expect } from 'vitest';
import { choosePlural } from './choose-plural.util';

const NIGHTS = { one: 'ніч', few: 'ночі', many: 'ночей' };

describe('choosePlural', () => {
  it('chooses the Ukrainian form of the noun by the count', () => {
    expect(choosePlural(1, NIGHTS)).toBe('1 ніч');
    expect(choosePlural(3, NIGHTS)).toBe('3 ночі');
    expect(choosePlural(5, NIGHTS)).toBe('5 ночей');
    expect(choosePlural(21, NIGHTS)).toBe('21 ніч');
  });
});
