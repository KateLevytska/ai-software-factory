---
name: tpl-data-table
description: Scaffolds a table of records on the angular22-primeng-tailwind stack (patterns staff-admin and report-builder, reference-frontend table) - PrimeNG p-table with a search over every column, a status filter, sortable columns, pages of the page's size from the product's variables (`[pageSize]`, PRODUCT_CONFIG.domain.pages), optional selection with "Selected N of M" and a slot for bulk actions, and a CSV download. Use for the staff page, reports and other admin tables.
---

# Data table

Rules: FE-UI-01, FE-UI-02, FE-FORM-01, FE-PRIME-03, FE-TEXT-01. Factory defaults: DEF-UI-09, DEF-UI-10 (skill `factory-defaults`).

`$SCAFFOLD` is `stack.yaml → commands.scaffold`; the prefix comes from `project.yaml → frontend.prefix` (examples use `acme`).

## Run

Run from the frontend root (`stack.yaml → paths.root`) so the project's Prettier formats the result:

```bash
$SCAFFOLD tpl-data-table --prefix acme
```

The command prints JSON: `created` (paths relative to `src/app`) goes into `changedFiles` with `scaffoldedBy: "tpl-data-table"`; `next` lists the follow-up edits. It never overwrites a file: when its files exist, use them.

## Options

None.

## Creates

```
shared/
  ui/data-table/   DataTable: rows, columns, texts, statuses, statusField, selectable, [(selection)], exportName;
                   tableActions slot; search and status filter (Signal Forms), sort, pages, CSV
  models/          DataRow, DataColumn, StatusOption, DataTableTexts, TableFilter
  utils/           filterRows
```

## Requires

The colour tokens `canvas`, `text-secondary`.

## Staff (domain booking, skill `booking-staff-reports`)

```html
<acme-data-table [rows]="staffRows()" [columns]="columns" [texts]="text.table" [statuses]="statusOptions"
  statusField="status" [selectable]="true" [(selection)]="selected" exportName="staff">
  <button tableActions pButton type="button" [outlined]="true" [disabled]="!canBlock()" (click)="block()">{{ text.block }}</button>
  <button tableActions pButton type="button" [outlined]="true" [disabled]="!canUnblock()" (click)="unblock()">{{ text.unblock }}</button>
  <button tableActions pButton type="button" severity="danger" [disabled]="!canArchive()" (click)="confirmArchive()">{{ text.archive }}</button>
</acme-data-table>
```

- Rows are mapped once from the API (`fe-api-models`): an id and each column's value in words — the status as its label, dates formatted —, so search, sort and the CSV show what the user reads.
- `canBlock`, `canUnblock`, `canArchive` are computed from the selection: an action is enabled only when it applies to every selected row (reference: Block, Unblock, Archive).
- Block, Unblock and Archive each ask first (`ConfirmService`, FE-PRIME-04, DEF-UI-14), naming the e-mails.
- Reports use the same table without selection; CSV is the table's own. PDF and Excel will come from the server later (`docs/todo.md`): never add export libraries to the frontend.

Generated code passes build, lint, tests and Prettier as is (checked by `verify-sandbox.mjs`). Keep it that way: extend, do not delete, the generated tests.
