/** One value of a report row: its text, and whether it says that there is none (drawn quieter). */
export interface ReportTableCell {
  readonly text: string;
  readonly muted: boolean;
}

/** One row of a report: its header cell (a receptionist, a hotel) and the values in the columns after it. */
export interface ReportTableRow {
  readonly key: string;
  readonly name: string;
  readonly cells: readonly ReportTableCell[];
}
