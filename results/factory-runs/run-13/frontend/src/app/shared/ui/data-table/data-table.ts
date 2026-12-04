import { NgTemplateOutlet } from '@angular/common';
import { Component, TemplateRef, computed, contentChild, input, model } from '@angular/core';
import { DataTableCellTone } from '@shared/models/data-table-cell-tone.enum';
import type { DataTableCellContext } from '@shared/models/data-table-cell-context.model';
import type { DataTableColumn } from '@shared/models/data-table-column.model';
import type { DataTableSort } from '@shared/models/data-table-sort.model';
import { DataTableVariant } from '@shared/models/data-table-variant.enum';
import { Checkbox } from '@shared/ui/checkbox/checkbox';
import { Icon } from '@shared/ui/icon/icon';
import { Pager } from '@shared/ui/pager/pager';
import { changeSelection } from '@shared/utils/change-selection.util';
import { describeSort } from '@shared/utils/describe-sort.util';
import { findNextSort } from '@shared/utils/find-next-sort.util';
import { listCellClasses } from '@shared/utils/list-cell-classes.util';
import {
  DATA_TABLE_COMMON,
  DATA_TABLE_PARTS,
  DATA_TABLE_SORT_ICON,
  DATA_TABLE_SKELETON,
  DATA_TABLE_TEXT,
} from './data-table.constants';

/**
 * The design system's data table (`ht-data-table`): sortable column headers (`aria-sort`), rows with a
 * checkbox each (a chosen row is `aria-selected`), and the pager under it. The page owns the data: it
 * passes the `columns` and the `rows` of the current page in the order of `sortedBy`, keeps the chosen
 * row keys (`selected`) and the current page, and writes what each cell shows in the `cell` template
 * (`<ng-template #cell let-row let-column="column">`). The slot `bar` takes the selection bar. It
 * scrolls sideways inside its own container on phones, never the page.
 */
@Component({
  selector: 'ht-data-table',
  imports: [NgTemplateOutlet, Checkbox, Icon, Pager],
  templateUrl: './data-table.html',
  host: { class: 'contents' },
})
export class DataTable<T> {
  readonly variant = input(DataTableVariant.Default);
  readonly columns = input.required<readonly DataTableColumn[]>();
  /** The rows of the current page, already in the order of `sortedBy`. */
  readonly rows = input<readonly T[]>([]);
  /** The key that tells a row from the others: what `selected` holds. */
  readonly rowKey = input.required<(row: T) => string>();
  /** The words that name a row for «Обрати …», as a screen reader reads its box. */
  readonly rowLabel = input.required<(row: T) => string>();
  /** The keys of the chosen rows. */
  readonly selected = model<readonly string[]>([]);
  /** The sorted column and its direction, or none. */
  readonly sortedBy = model<DataTableSort | null>(null);
  /** The current page, counted from 1. */
  readonly page = model(1);
  readonly pageCount = input(1);
  /** The tone of a cell, which sets the colour of its `td`: the page decides it from the row and the column. */
  readonly cellTone = input<(row: T, column: DataTableColumn) => DataTableCellTone>(
    () => DataTableCellTone.Default
  );
  /** What a screen reader says while the rows load (the loading variant). */
  readonly loadingLabel = input<string>(DATA_TABLE_TEXT.loading);

  protected readonly cell = contentChild.required<TemplateRef<DataTableCellContext<T>>>('cell');
  protected readonly text = DATA_TABLE_TEXT;
  protected readonly common = DATA_TABLE_COMMON;
  protected readonly skeleton = DATA_TABLE_SKELETON;
  protected readonly variants = DataTableVariant;
  protected readonly selectable = computed(() => this.variant() === DataTableVariant.Default);
  protected readonly parts = computed(() =>
    this.variant() === DataTableVariant.Archive
      ? DATA_TABLE_PARTS[DataTableVariant.Archive]
      : DATA_TABLE_PARTS[DataTableVariant.Default]
  );
  protected readonly headers = computed(() => {
    const sorted = this.sortedBy();
    return this.columns().map(column => ({
      column,
      ariaSort: column.sortable ? describeSort(sorted, column.key) : null,
      // The arrow of the sorted column only: a list of none or one, so the template needs no nested @if.
      icons: sorted?.key === column.key ? [DATA_TABLE_SORT_ICON[sorted.direction]] : [],
    }));
  });
  protected readonly views = computed(() => {
    const rowKey = this.rowKey();
    const rowLabel = this.rowLabel();
    const columns = this.columns();
    const cellTone = this.cellTone();
    return this.rows().map(row => {
      const key = rowKey(row);
      return {
        row,
        key,
        label: rowLabel(row),
        chosen: this.selected().includes(key),
        cellClasses: listCellClasses(row, columns, cellTone),
      };
    });
  });
  protected readonly allKeys = computed(() => this.views().map(view => view.key));
  protected readonly allChosen = computed(
    () => this.views().length > 0 && this.views().every(view => view.chosen)
  );

  protected toggle(keys: readonly string[], chosen: boolean): void {
    this.selected.set(changeSelection(this.selected(), keys, chosen));
  }

  protected changeSort(column: DataTableColumn): void {
    this.sortedBy.set(findNextSort(this.sortedBy(), column.key));
  }
}
