// B-09 AC-6: the shared page of a list — the defaults of the contract, the window and the total read together.
import { describe, expect, it } from 'vitest';
import { buildContainsPattern, loadPage, readPageRequest } from '../../src/core/page.ts';

describe('the page of a list', () => {
  it('B-09 AC-6: a request without page and size is the first page of the largest size', () => {
    expect(readPageRequest({})).toEqual({ page: 0, size: 100 });
    expect(readPageRequest({ page: 3, size: 20 })).toEqual({ page: 3, size: 20 });
  });

  it('B-09 AC-6: a search text is a pattern that means itself: the characters of LIKE are escaped', () => {
    expect(buildContainsPattern('Lviv')).toBe('%Lviv%');
    expect(buildContainsPattern('50%_off\\')).toBe('%50\\%\\_off\\\\%');
  });

  it('B-09 AC-6: the window skips the pages before and the answer carries the total', async () => {
    const windows: unknown[] = [];

    const page = await loadPage(
      { page: 2, size: 5 },
      {
        list: window => {
          windows.push(window);
          return Promise.resolve(['a', 'b']);
        },
        count: () => Promise.resolve(12),
      }
    );

    expect(windows).toEqual([{ limit: 5, offset: 10 }]);
    expect(page).toEqual({ items: ['a', 'b'], total: 12, page: 2, size: 5 });
  });
});
