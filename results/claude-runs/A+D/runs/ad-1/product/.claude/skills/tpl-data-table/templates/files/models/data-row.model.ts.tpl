/** A row as the table shows it: its id and each column's value, already in words (fe-api-models). */
export type DataRow = Readonly<Record<string, string | number | null>> & { readonly id: string };
