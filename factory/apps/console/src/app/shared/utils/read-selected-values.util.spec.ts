import { describe, it, expect } from 'vitest';
import { readSelectedValues } from './read-selected-values.util';

describe('readSelectedValues', () => {
  it('returns the values of the chosen options in their order', () => {
    const select = document.createElement('select');
    select.multiple = true;
    for (const value of ['F-01', 'F-02', 'B-01']) {
      const option = document.createElement('option');
      option.value = value;
      option.selected = value !== 'F-02';
      select.append(option);
    }
    expect(readSelectedValues(select)).toEqual(['F-01', 'B-01']);
  });
});
