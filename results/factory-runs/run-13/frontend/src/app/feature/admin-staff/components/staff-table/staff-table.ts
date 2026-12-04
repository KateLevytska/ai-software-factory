import { Component, input, model, output } from '@angular/core';
import type { DataTableColumn } from '@shared/models/data-table-column.model';
import type { DataTableSort } from '@shared/models/data-table-sort.model';
import type { DataTableVariant } from '@shared/models/data-table-variant.enum';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { StaffColumn } from '@shared/models/staff-column.enum';
import { STAFF_COLUMNS } from '@shared/models/staff-table.constants';
import { Badge } from '@shared/ui/badge/badge';
import { Button } from '@shared/ui/button/button';
import { DataTable } from '@shared/ui/data-table/data-table';
import { SelectionBar } from '@shared/ui/selection-bar/selection-bar';
import { ADMIN_STAFF_TEXT, STAFF_ACTION_TEXT } from '../../models/admin-staff.constants';
import { StaffAction } from '../../models/staff-action.enum';
import type { StaffRowViewModel } from '../../models/staff.model';
import { findAccountCellTone } from '../../utils/find-account-cell-tone.util';

/**
 * The staff table (`ht-data-table` with its cells and `ht-selection-bar`, UC-21): the columns of the
 * staff, a row's words and status badge, and — while rows are chosen — the bar with «Скасувати» (the
 * choice) and Block, Unblock and Archive, each enabled only where `allowed` says it applies. The page
 * owns the rows, the choice, the sort and the page; the actions are emitted, never run here.
 */
@Component({
  selector: 'ht-staff-table',
  imports: [Badge, Button, DataTable, SelectionBar],
  templateUrl: './staff-table.html',
  host: { class: 'contents' },
})
export class StaffTable {
  readonly variant = input.required<DataTableVariant>();
  readonly rows = input<readonly StaffRowViewModel[]>([]);
  /** The count of all the accounts of the list, not only those of the page. */
  readonly total = input(0);
  readonly pageCount = input(1);
  /** Which actions apply to every chosen account. */
  readonly allowed = input.required<Record<StaffAction, boolean>>();
  /** The admin pressed an action of the bar. */
  readonly asked = output<StaffAction>();
  readonly page = model(1);
  readonly sortedBy = model<DataTableSort | null>(null);
  readonly selected = model<readonly string[]>([]);

  protected readonly text = ADMIN_STAFF_TEXT;
  protected readonly actionText = STAFF_ACTION_TEXT;
  protected readonly actions = StaffAction;
  protected readonly columns: readonly DataTableColumn[] = STAFF_COLUMNS;
  protected readonly columnKey = StaffColumn;
  protected readonly secondary = ButtonVariant.Secondary;
  protected readonly danger = ButtonVariant.Danger;
  protected readonly textButton = ButtonVariant.Text;
  protected readonly rowKey = (row: StaffRowViewModel): string => row.id;
  protected readonly rowLabel = (row: StaffRowViewModel): string =>
    ADMIN_STAFF_TEXT.rowLabel(row.hasName ? row.name : '', row.email);
  protected readonly cellTone = findAccountCellTone;

  protected clearSelection(): void {
    this.selected.set([]);
  }
}
