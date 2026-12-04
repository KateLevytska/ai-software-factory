import { describe, it, expect } from 'vitest';
import { toggleItem } from './toggle-item.util';

describe('toggleItem', () => {
  it('adds a missing item at the end and removes a present one', () => {
    expect(toggleItem(['a'], 'b')).toEqual(['a', 'b']);
    expect(toggleItem(['a', 'b'], 'a')).toEqual(['b']);
  });
});
