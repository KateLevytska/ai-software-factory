import { describe, it, expect } from 'vitest';
import { SortDirection } from '@shared/models/sort-direction.enum';
import { toStaffParams } from './to-staff-params.util';

describe('toStaffParams', () => {
  it('F-36 AC-1: sends only what is chosen, the page counted from 0 and the API name of the sorted column', () => {
    expect(
      toStaffParams({
        archived: false,
        search: 'olena',
        status: 'ACTIVE',
        sort: { key: 'lastSignIn', direction: SortDirection.Descending },
        page: 3,
      })
    ).toMatchObject({
      archived: false,
      query: 'olena',
      status: ['ACTIVE'],
      sort: 'lastSignInAt,desc',
      page: 2,
    });
  });

  it('F-36 AC-1: leaves the search, the status and the sort out while they are empty', () => {
    const params = toStaffParams({ archived: true, search: '', status: '', sort: null, page: 1 });
    expect(Object.keys(params).sort()).toEqual(['archived', 'page', 'size']);
    expect(params['archived']).toBe(true);
  });
});
