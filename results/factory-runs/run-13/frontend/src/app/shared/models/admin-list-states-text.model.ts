/** The words of the states of an admin's list (`ht-admin-list-states`): what it says while it loads, when it is empty and when it could not be read. */
export interface AdminListStatesText {
  readonly loading: string;
  readonly emptyTitle: string;
  readonly emptyHint: string;
  /** The one word of the way to add the first item. */
  readonly add: string;
  readonly errorTitle: string;
  readonly errorHint: string;
  readonly retry: string;
}
