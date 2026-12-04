import { describe, it, expect } from 'vitest';
import { moveListEntry } from './move-list-entry.util';

const list = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

describe('moveListEntry', () => {
  it('F-34 AC-2: moves an entry up or down one place and leaves the given list as it was', () => {
    expect(moveListEntry(list, 'b', -1).map(entry => entry.id)).toEqual(['b', 'a', 'c']);
    expect(moveListEntry(list, 'b', 1).map(entry => entry.id)).toEqual(['a', 'c', 'b']);
    expect(list.map(entry => entry.id)).toEqual(['a', 'b', 'c']);
  });

  it('F-34 AC-2: keeps the order when the first moves up, the last moves down or the id is unknown', () => {
    expect(moveListEntry(list, 'a', -1).map(entry => entry.id)).toEqual(['a', 'b', 'c']);
    expect(moveListEntry(list, 'c', 1).map(entry => entry.id)).toEqual(['a', 'b', 'c']);
    expect(moveListEntry(list, 'x', 1).map(entry => entry.id)).toEqual(['a', 'b', 'c']);
  });
});
