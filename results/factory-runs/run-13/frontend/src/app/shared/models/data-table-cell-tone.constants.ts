import { DataTableCellTone } from './data-table-cell-tone.enum';

/** The classes of the `td` of each tone, as the template's `bodyCell` draws them (FE-UI-05). */
export const DATA_TABLE_CELL_CLASS: Record<DataTableCellTone, string> = {
  [DataTableCellTone.Default]: 'px-4 py-2 text-text',
  [DataTableCellTone.Secondary]: 'px-4 py-2 text-text-secondary',
  [DataTableCellTone.Plain]: 'px-4 py-2',
};
