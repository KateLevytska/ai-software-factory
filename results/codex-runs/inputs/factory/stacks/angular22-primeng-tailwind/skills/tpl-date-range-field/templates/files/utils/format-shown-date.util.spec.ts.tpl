import { describe, it, expect } from 'vitest';
import { formatShownDate } from './format-shown-date.util';

describe('formatShownDate', () => {
  it('shows a day first', () => {
    expect(formatShownDate('2026-12-12')).toBe('12.12.2026');
  });
});
