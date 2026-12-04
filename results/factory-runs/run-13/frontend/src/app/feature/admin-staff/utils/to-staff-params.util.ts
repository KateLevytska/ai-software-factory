import { StaffColumn } from '@shared/models/staff-column.enum';
import { SortDirection } from '@shared/models/sort-direction.enum';
import { ADMIN_STAFF_CONFIG } from '../admin-staff.config';
import type { StaffQuery } from '../models/staff.model';

const FIRST_PAGE = 1;
/** The column whose key is not the contract's sort name (`StaffSort`). */
const API_SORT_KEY: Readonly<Record<string, string>> = {
  [StaffColumn.LastSignIn]: 'lastSignInAt',
};
const SORT_DIRECTION: Record<SortDirection, string> = {
  [SortDirection.Ascending]: 'asc',
  [SortDirection.Descending]: 'desc',
};

/** The query string of the list (`listStaff`): the archive flag, what is searched, the status, the sort as `key,direction`, and the page counted from 0. What is empty is not sent. */
export function toStaffParams(
  query: StaffQuery
): Record<string, string | number | boolean | string[]> {
  return {
    archived: query.archived,
    ...(query.search === '' ? {} : { query: query.search }),
    ...(query.status === '' ? {} : { status: [query.status] }),
    ...(query.sort === null
      ? {}
      : {
          sort: `${API_SORT_KEY[query.sort.key] ?? query.sort.key},${SORT_DIRECTION[query.sort.direction]}`,
        }),
    page: query.page - FIRST_PAGE,
    size: ADMIN_STAFF_CONFIG.pageSize,
  };
}
