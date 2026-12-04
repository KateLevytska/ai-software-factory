import { Component, computed, input, model, signal, viewChild } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { ButtonDirective } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { MultiSelect } from 'primeng/multiselect';
import { SortableColumn, SortIcon, Table, TableCheckbox, TableHeaderCheckbox } from 'primeng/table';
import { DataColumn } from '../../models/data-column.model';
import { DataRow } from '../../models/data-row.model';
import { DataTableTexts } from '../../models/data-table-texts.model';
import { StatusOption } from '../../models/status-option.model';
import { TableFilter } from '../../models/table-filter.model';
import { filterRows } from '../../utils/filter-rows.util';

const NO_FILTER: TableFilter = { query: '', statuses: [] };

let nextId = 0;

/**
 * A table of records (patterns staff-admin, report-builder; reference-frontend table): a search over
 * every column, a status filter, sortable columns, pages of 10, optional selection with "Selected
 * N of M" and the actions on it (projected `tableActions`), and a CSV download of what is shown.
 */
@Component({
  selector: '__prefix__-data-table',
  imports: [
    FormField,
    ButtonDirective,
    InputText,
    MultiSelect,
    Table,
    SortableColumn,
    SortIcon,
    TableCheckbox,
    TableHeaderCheckbox,
  ],
  templateUrl: './data-table.html',
})
export class DataTable {
  readonly rows = input.required<readonly DataRow[]>();
  readonly columns = input.required<readonly DataColumn[]>();
  readonly texts = input.required<DataTableTexts>();
  /** The statuses to filter by, in the words of the status column; none: no filter. */
  readonly statuses = input<readonly StatusOption[]>([]);
  /** The column holding a row's status. */
  readonly statusField = input<string | null>(null);
  readonly selectable = input(false);
  readonly selection = model<DataRow[]>([]);
  /** The CSV file's name, without the extension. */
  readonly exportName = input('table');
  /** Rows a page: the page's own size of the product's variables (PRODUCT_CONFIG.domain.pages). */
  readonly pageSize = input.required<number>();

  private readonly table = viewChild.required<Table>('table');
  protected readonly ids = { search: `__prefix__-table-search-${nextId++}` };
  protected readonly filter = signal<TableFilter>(NO_FILTER);
  protected readonly filterForm = form(this.filter);
  /** PrimeNG takes mutable arrays. */
  protected readonly columnList = computed(() => [...this.columns()]);
  protected readonly statusOptions = computed(() => [...this.statuses()]);
  protected readonly shownRows = computed(() => filterRows(this.rows(), this.filter(), this.statusField()));
  protected readonly selectedText = computed(() =>
    this.texts().selected(this.selection().length, this.rows().length)
  );
  protected readonly hasSelection = computed(() => this.selection().length > 0);
  protected readonly paged = computed(() => this.shownRows().length > this.pageSize());

  protected clearSelection(): void {
    this.selection.set([]);
  }

  protected exportCsv(): void {
    this.table().exportCSV();
  }
}
