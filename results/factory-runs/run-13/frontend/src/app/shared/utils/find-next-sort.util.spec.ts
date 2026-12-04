import { describe, it, expect } from 'vitest';
import { SortDirection } from '../models/sort-direction.enum';
import { findNextSort } from './find-next-sort.util';

describe('findNextSort', () => {
  it('F-09 AC-2: starts a column that is not sorted ascending', () => {
    expect(findNextSort(null, 'name')).toEqual({ key: 'name', direction: SortDirection.Ascending });
    expect(findNextSort({ key: 'date', direction: SortDirection.Descending }, 'name')).toEqual({
      key: 'name',
      direction: SortDirection.Ascending,
    });
  });

  it('F-09 AC-2: turns the sorted column round', () => {
    const ascending = { key: 'name', direction: SortDirection.Ascending };
    const descending = findNextSort(ascending, 'name');
    expect(descending.direction).toBe(SortDirection.Descending);
    expect(findNextSort(descending, 'name').direction).toBe(SortDirection.Ascending);
  });
});
