import { PRODUCT_CONFIG } from '@core/config/product.config';
import type { DataTableSort } from '@shared/models/data-table-sort.model';
import { SortDirection } from '@shared/models/sort-direction.enum';
import { StaffColumn } from '@shared/models/staff-column.enum';

/** The product's variable as a plain string, so both of its values can be compared. */
const HOTELS_PER_RECEPTIONIST: string = PRODUCT_CONFIG.domain.staff.hotelsPerReceptionist;
const SEVERAL_HOTELS = 'many';

/** Settings of the admin's staff page (FE-STRUCT-11). */
export const ADMIN_STAFF_CONFIG = {
  /** The list opens sorted by name, as the design draws it: the header shows the order. */
  defaultSort: { key: StaffColumn.Name, direction: SortDirection.Ascending } as DataTableSort,
  /** A receptionist may serve several hotels (`domain.staff.hotelsPerReceptionist`): the dialog then offers a multiselect, else one hotel. */
  severalHotels: HOTELS_PER_RECEPTIONIST === SEVERAL_HOTELS,
  /** Accounts a page: the product's variable. */
  pageSize: PRODUCT_CONFIG.domain.pages.staff,
  /** How long the search waits for the next key before it asks the server (FE-PERF-04). */
  searchDebounceMs: 300,
  /** The count of pages of a list with nothing in it. */
  minPageCount: 1,
  /** The hotels the add dialog offers: the API's largest page, so a receptionist's hotel is chosen from all of them. */
  hotelChoicesSize: 100,
} as const;
