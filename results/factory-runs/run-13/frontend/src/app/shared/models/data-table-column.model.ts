/** One column of `ht-data-table`: the key the page reads its cell by, the header and whether it sorts. */
export interface DataTableColumn {
  readonly key: string;
  readonly header: string;
  readonly sortable?: boolean;
}
