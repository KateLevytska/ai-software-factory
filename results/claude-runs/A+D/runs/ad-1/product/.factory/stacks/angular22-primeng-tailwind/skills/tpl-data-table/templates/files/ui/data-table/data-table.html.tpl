<div class="on-canvas flex flex-col gap-4 rounded-card bg-canvas p-4 shadow-lg">
  <div class="flex flex-col gap-3 md:flex-row md:items-center">
    <label [for]="ids.search" class="sr-only">{{ texts().search }}</label>
    <input pInputText type="search" [id]="ids.search" [formField]="filterForm.query" [placeholder]="texts().search" class="md:w-72" />
    @if (statuses().length > 0) {
      <p-multiselect
        [formField]="filterForm.statuses"
        [options]="statusOptions()"
        optionLabel="label"
        optionValue="label"
        [placeholder]="texts().statusFilter"
        [attr.aria-label]="texts().statusFilter"
      />
    }
    <button pButton type="button" [outlined]="true" class="md:ml-auto" (click)="exportCsv()">
      {{ texts().downloadCsv }}
    </button>
  </div>
  @if (selectable()) {
    <div class="flex flex-wrap items-center gap-3">
      <p class="text-body-sm" aria-live="polite">{{ selectedText() }}</p>
      <button pButton type="button" [text]="true" size="small" [disabled]="!hasSelection()" (click)="clearSelection()">
        {{ texts().clearSelection }}
      </button>
      <div class="flex flex-wrap gap-2 md:ml-auto">
        <ng-content select="[tableActions]" />
      </div>
    </div>
  }
  <p-table
    #table
    [value]="shownRows()"
    [columns]="columnList()"
    dataKey="id"
    [(selection)]="selection"
    [paginator]="paged()"
    [rows]="pageSize()"
    [exportFilename]="exportName()"
  >
    <ng-template #header let-columns>
      <tr>
        @if (selectable()) {
          <th class="w-12"><p-table-header-checkbox /></th>
        }
        @for (column of columns; track column.field) {
          <th [pSortableColumn]="column.field">
            {{ column.header }}
            <p-sort-icon [field]="column.field" />
          </th>
        }
      </tr>
    </ng-template>
    <ng-template #body let-row let-columns="columns">
      <tr>
        @if (selectable()) {
          <td><p-table-checkbox [value]="row" /></td>
        }
        @for (column of columns; track column.field) {
          <td>{{ row[column.field] }}</td>
        }
      </tr>
    </ng-template>
    <ng-template #emptymessage let-columns>
      <tr>
        <td [attr.colspan]="columns.length + 1" class="py-8 text-center text-text-secondary">{{ texts().empty }}</td>
      </tr>
    </ng-template>
  </p-table>
</div>
