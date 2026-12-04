import type { BadgeVariant } from '@shared/models/badge-variant.enum';
import type { StaffRole, StaffStatus } from '@shared/api/generated/api-models';
import type { DataTableSort } from '@shared/models/data-table-sort.model';

/** One account of the staff table as a row shows it; mapped from the API's member in the service (FE-DATA-03). */
export interface StaffRowViewModel {
  readonly id: string;
  /** The words of the name column: the full name, or «Ще не вказано» until the invitation is accepted. */
  readonly name: string;
  readonly hasName: boolean;
  /** The signed-in admin's own row: its name carries «(ви)». */
  readonly isSelf: boolean;
  readonly email: string;
  readonly role: StaffRole;
  /** What names the account in a sentence: the name, or the e-mail while it has none. */
  readonly label: string;
  readonly roleText: string;
  /** The hotel's name, or «—» for an admin. */
  readonly hotelText: string;
  readonly createdText: string;
  readonly status: StaffStatus;
  readonly statusText: string;
  /** The badge that draws the status. */
  readonly badge: BadgeVariant;
  /** The last sign-in, or «—» before the first one. */
  readonly lastSignInText: string;
  readonly hasSignedIn: boolean;
}

/** A page of accounts with the count of all of them and of the pages. */
export interface StaffListViewModel {
  readonly items: readonly StaffRowViewModel[];
  readonly total: number;
  readonly pageCount: number;
}

/** What the list asks the server for: the tab, the search, the status (empty: any), the sort and the page counted from 1. */
export interface StaffQuery {
  readonly archived: boolean;
  readonly search: string;
  readonly status: string;
  readonly sort: DataTableSort | null;
  readonly page: number;
}

/** What the add dialog holds: the e-mail, the role and the hotel (empty until chosen). */
export interface StaffInviteFormModel {
  readonly email: string;
  readonly role: string;
  /** The hotel of a receptionist who serves one. */
  readonly hotelId: string;
  /** The hotels of a receptionist who serves several. */
  readonly hotelIds: string[];
}

export const EMPTY_STAFF_INVITE_FORM: StaffInviteFormModel = {
  email: '',
  role: '',
  hotelId: '',
  hotelIds: [],
};
