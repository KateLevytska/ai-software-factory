import { describe, it, expect } from 'vitest';
import { escapeCharacterClass } from './escape-character-class.util';

describe('escapeCharacterClass', () => {
  it('escapes what a character class reads as syntax and keeps the rest', () => {
    const special = `!@#$%^&*()_+-=[]{};':"\\|,.<>/?~\``;
    const pattern = new RegExp(`^[${escapeCharacterClass(special)}]+$`);
    expect(pattern.test(special)).toBe(true);
    expect(pattern.test('a')).toBe(false);
  });
});
