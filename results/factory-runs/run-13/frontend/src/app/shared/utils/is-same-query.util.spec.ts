import { describe, it, expect } from 'vitest';
import { isSameQuery } from './is-same-query.util';

describe('isSameQuery', () => {
  it('F-21 AC-3: tells a search from the same search and from another', () => {
    expect(isSameQuery({ guests: 2 }, { guests: 2 })).toBe(true);
    expect(isSameQuery({ guests: 2 }, { guests: 3 })).toBe(false);
  });

  it('F-29 AC-2: the same values are the same query, a changed one is not', () => {
    expect(isSameQuery({ page: 2, guest: 'Ол' }, { page: 2, guest: 'Ол' })).toBe(true);
    expect(isSameQuery({ page: 2 }, { page: 3 })).toBe(false);
  });
});
