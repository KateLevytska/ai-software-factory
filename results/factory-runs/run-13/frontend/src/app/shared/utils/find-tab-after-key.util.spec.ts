import { describe, it, expect } from 'vitest';
import { findTabAfterKey } from './find-tab-after-key.util';

describe('findTabAfterKey', () => {
  it('F-09 AC-2: steps by one with the arrows and wraps round', () => {
    expect(findTabAfterKey('ArrowRight', 0, 3)).toBe(1);
    expect(findTabAfterKey('ArrowRight', 2, 3)).toBe(0);
    expect(findTabAfterKey('ArrowLeft', 1, 3)).toBe(0);
    expect(findTabAfterKey('ArrowLeft', 0, 3)).toBe(2);
  });

  it('F-09 AC-2: jumps to the first and the last tab with Home and End', () => {
    expect(findTabAfterKey('Home', 2, 3)).toBe(0);
    expect(findTabAfterKey('End', 0, 3)).toBe(2);
  });

  it('F-09 AC-2: leaves any other key and an empty list alone', () => {
    expect(findTabAfterKey('a', 0, 3)).toBeNull();
    expect(findTabAfterKey('ArrowRight', 0, 0)).toBeNull();
  });
});
