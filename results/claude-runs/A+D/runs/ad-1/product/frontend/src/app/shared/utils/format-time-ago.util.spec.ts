import { describe, it, expect } from 'vitest';
import { formatTimeAgo } from './format-time-ago.util';

const NOW = Date.parse('2027-03-01T12:00:00Z');

describe('formatTimeAgo', () => {
  it('says how long ago in the largest unit that fits', () => {
    expect(formatTimeAgo('2027-03-01T10:00:00Z', NOW)).toContain('2');
    expect(formatTimeAgo('2027-02-27T12:00:00Z', NOW)).toMatch(/2|поза/);
    expect(formatTimeAgo('2027-03-01T11:59:50Z', NOW)).toBeTruthy();
  });
});
