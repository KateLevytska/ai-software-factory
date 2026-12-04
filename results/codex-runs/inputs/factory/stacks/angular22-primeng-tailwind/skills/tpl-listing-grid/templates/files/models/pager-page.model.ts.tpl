/** A numbered page of a pager: its 0-based index, its number for screen readers, whether it is shown. */
export interface PagerPage {
  readonly index: number;
  readonly label: string;
  readonly current: boolean;
}
