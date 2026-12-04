import { describe, it, expect } from 'vitest';
import { calculateRefreshDelay } from './calculate-refresh-delay.util';

const NOW = Date.parse('2026-12-02T10:00:00Z');
const BEFORE_MS = 300_000;

describe('calculateRefreshDelay', () => {
  it('F-02 AC-3: waits until the margin before the expiry', () => {
    expect(calculateRefreshDelay('2026-12-02T10:15:00Z', NOW, BEFORE_MS)).toBe(600_000);
  });

  it('F-02 AC-3: refreshes at once when the margin has begun or the token has expired', () => {
    expect(calculateRefreshDelay('2026-12-02T10:04:00Z', NOW, BEFORE_MS)).toBe(0);
    expect(calculateRefreshDelay('2026-12-02T09:00:00Z', NOW, BEFORE_MS)).toBe(0);
  });
});
