import { describe, it, expect, vi } from 'vitest';
import type { Router } from '@angular/router';
import { showSearch } from './show-search.util';

describe('showSearch', () => {
  const route = ['/', 'hotels', 'h-1'];

  it('F-21 AC-3: goes to the address of a changed search', () => {
    const navigate = vi.fn();
    const reload = vi.fn();
    showSearch(
      { navigate } as unknown as Router,
      { commands: route, current: {}, next: { guests: 2 } },
      reload
    );
    expect(navigate).toHaveBeenCalledWith(route, { queryParams: { guests: 2 } });
    expect(reload).not.toHaveBeenCalled();
  });

  it('F-21 AC-3: asks again for the same search instead of navigating', () => {
    const navigate = vi.fn();
    const reload = vi.fn();
    showSearch(
      { navigate } as unknown as Router,
      { commands: route, current: { guests: 2 }, next: { guests: 2 } },
      reload
    );
    expect(reload).toHaveBeenCalledOnce();
    expect(navigate).not.toHaveBeenCalled();
  });
});
