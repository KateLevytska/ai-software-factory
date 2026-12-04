/** The looks of the design system's data table (`ht-data-table`). */
export enum DataTableVariant {
  /** Rows with a checkbox each; a chosen row is marked. */
  Default = 'default',
  /** No checkboxes: nothing in it can be chosen. */
  Archive = 'archive',
  /** Skeleton rows while the data is read. */
  Loading = 'loading',
}
