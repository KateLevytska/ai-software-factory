import { describe, it, expect } from 'vitest';
import { formatFieldValue } from './format-field-value.util';

describe('formatFieldValue', () => {
  it('F-35 AC-3: writes a text as it is, a list joined by commas, a number as its digits and nothing as empty', () => {
    expect(formatFieldValue('Люкс')).toBe('Люкс');
    expect(formatFieldValue(['wifi', 'tv'])).toBe('wifi,tv');
    expect(formatFieldValue(2200.5)).toBe('2200.5');
    expect(formatFieldValue(null)).toBe('');
  });
});
