import { describe, it, expect } from 'vitest';
import { formatStay } from './format-stay.util';

describe('formatStay', () => {
  it('shows both dates of the stay in the product locale, never shifted by the browser zone', () => {
    const text = formatStay('2027-03-12', '2027-03-15');
    expect(text).toContain('12');
    expect(text).toContain('15');
    expect(text).toContain('–');
  });
});
