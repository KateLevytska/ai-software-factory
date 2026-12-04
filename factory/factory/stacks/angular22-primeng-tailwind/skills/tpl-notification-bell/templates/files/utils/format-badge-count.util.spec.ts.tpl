import { describe, it, expect } from 'vitest';
import { formatBadgeCount } from './format-badge-count.util';

describe('formatBadgeCount', () => {
  it('shows no badge without unread notifications', () => {
    expect(formatBadgeCount(0, 9)).toBeNull();
  });

  it('shows the count up to the limit, then the limit with a plus', () => {
    expect(formatBadgeCount(9, 9)).toBe('9');
    expect(formatBadgeCount(12, 9)).toBe('9+');
  });
});
