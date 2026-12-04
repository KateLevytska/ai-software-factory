/** Texts of a table, from the page's constants (FE-TEXT-01). */
export interface DataTableTexts {
  readonly search: string;
  readonly statusFilter: string;
  /** "Вибрано 2 з 14". */
  readonly selected: (selected: number, total: number) => string;
  readonly clearSelection: string;
  readonly empty: string;
  readonly downloadCsv: string;
}
