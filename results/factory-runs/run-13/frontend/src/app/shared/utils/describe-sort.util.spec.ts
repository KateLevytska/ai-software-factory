import { describe, it, expect } from 'vitest';
import { SortDirection } from '../models/sort-direction.enum';
import { describeSort } from './describe-sort.util';

describe('describeSort', () => {
  it('F-09 AC-2: names the direction of the sorted column and none for the others', () => {
    const sort = { key: 'name', direction: SortDirection.Descending };
    expect(describeSort(sort, 'name')).toBe('descending');
    expect(describeSort(sort, 'date')).toBe('none');
    expect(describeSort(null, 'name')).toBe('none');
  });
});
