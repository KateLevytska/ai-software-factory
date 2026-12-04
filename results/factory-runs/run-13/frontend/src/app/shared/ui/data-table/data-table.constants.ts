import { DataTableVariant } from '@shared/models/data-table-variant.enum';
import { PRELOADER_TEXT } from '@shared/models/preloader.constants';
import { SortDirection } from '@shared/models/sort-direction.enum';

/** Texts of `ht-data-table` (FE-TEXT-01), in the language of `identity.locale`. */
export const DATA_TABLE_TEXT = {
  selectAll: 'Обрати всі рядки',
  selectRow: (name: string): string => `Обрати ${name}`,
  loading: PRELOADER_TEXT.label,
} as const;

/** The classes of the parts of a variant with rows, as its template draws them (`data-pt`, FE-UI-05). */
export interface DataTableParts {
  readonly table: string;
  readonly row: string;
}

/** The parts that differ between the two variants with rows: the table's least width and a row's chosen state. */
export const DATA_TABLE_PARTS: Record<
  Exclude<DataTableVariant, DataTableVariant.Loading>,
  DataTableParts
> = {
  [DataTableVariant.Default]: {
    table: 'w-full min-w-[56rem] border-collapse text-left text-body',
    row: 'border-b border-border hover:bg-info-soft aria-selected:bg-info-soft',
  },
  [DataTableVariant.Archive]: {
    table: 'w-full min-w-[52rem] border-collapse text-left text-body',
    row: 'border-b border-border hover:bg-info-soft',
  },
};

/** The parts every variant shares: the frame, the scroll container, the header and the cells. */
export const DATA_TABLE_COMMON = {
  root: 'flex flex-col border border-border bg-canvas on-canvas',
  tableContainer: 'overflow-x-auto',
  headerRow: 'border-b border-border',
  selectHeader: 'w-12 px-4 py-2',
  columnHeader: 'px-4 py-2 font-semibold text-text',
  sortButton:
    'inline-flex min-h-control items-center gap-1 hover:underline focus-visible:outline-2 focus-visible:outline-focus',
  sortIcon: 'size-3',
  selectCell: 'px-4 py-1',
  pager: 'border-t border-border p-3',
} as const;

const SKELETON_BAR = 'h-5 animate-pulse bg-border/30 motion-reduce:animate-none';

/** The skeleton of the loading variant: each row's bars, each with its width (the first cell is a box). */
export const DATA_TABLE_SKELETON = {
  root: DATA_TABLE_COMMON.root,
  tableContainer: DATA_TABLE_COMMON.tableContainer,
  rows: 'flex min-w-[56rem] flex-col',
  row: 'flex items-center gap-4 px-4 py-3',
  box: 'size-6 animate-pulse bg-border/30 motion-reduce:animate-none',
  bars: [
    [`w-32 ${SKELETON_BAR}`, `w-48 ${SKELETON_BAR}`, `w-28 ${SKELETON_BAR}`],
    [`w-40 ${SKELETON_BAR}`, `w-56 ${SKELETON_BAR}`, `w-24 ${SKELETON_BAR}`],
    [`w-36 ${SKELETON_BAR}`, `w-44 ${SKELETON_BAR}`, `w-32 ${SKELETON_BAR}`],
    [`w-44 ${SKELETON_BAR}`, `w-52 ${SKELETON_BAR}`, `w-28 ${SKELETON_BAR}`],
  ],
} as const;

/** The icon beside a sorted column's name: the arrow points the way the column is sorted. */
export const DATA_TABLE_SORT_ICON: Record<SortDirection, string> = {
  [SortDirection.Ascending]: 'chevron-up',
  [SortDirection.Descending]: 'chevron-down',
};
