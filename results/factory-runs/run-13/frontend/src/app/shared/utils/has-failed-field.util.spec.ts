import { describe, it, expect } from 'vitest';
import { hasFailedField } from './has-failed-field.util';

describe('hasFailedField', () => {
  it('F-21 AC-5: keeps the API’s reason only while the field holds the value it refused @BKG-INV-002', () => {
    expect(hasFailedField(['guests'], 'guests', { draft: 2, applied: 2 })).toBe(true);
    expect(hasFailedField(['guests'], 'guests', { draft: 3, applied: 2 })).toBe(false);
    expect(hasFailedField(['dates'], 'guests', { draft: 2, applied: 2 })).toBe(false);
  });
});
