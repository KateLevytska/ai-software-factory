import { describe, it, expect } from 'vitest';
import { changeSelection } from './change-selection.util';

describe('changeSelection', () => {
  it('F-09 AC-2: adds a chosen row once and removes an unchosen one', () => {
    expect(changeSelection(['a'], ['b'], true)).toEqual(['a', 'b']);
    expect(changeSelection(['a', 'b'], ['b'], true)).toEqual(['a', 'b']);
    expect(changeSelection(['a', 'b'], ['a'], false)).toEqual(['b']);
  });

  it('F-09 AC-2: chooses and clears every row at once', () => {
    expect(changeSelection(['c'], ['a', 'b'], true)).toEqual(['c', 'a', 'b']);
    expect(changeSelection(['a', 'b'], ['a', 'b'], false)).toEqual([]);
  });

  it('F-09 AC-2: does not change the list it is given', () => {
    const selected = ['a'];
    changeSelection(selected, ['b'], true);
    expect(selected).toEqual(['a']);
  });
});
