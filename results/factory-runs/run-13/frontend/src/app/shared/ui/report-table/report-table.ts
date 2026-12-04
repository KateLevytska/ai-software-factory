import { Component, computed, input } from '@angular/core';
import { ReportTableRow } from '@shared/models/report-table-row.model';
import { ReportKind } from '@shared/models/report-kind.enum';
import { REPORT_TABLE_TEXT } from './report-table.constants';

/**
 * The report's table on canvas (`ht-report-table`): a caption for assistive technology, the first
 * column a row header, numbers to the right, scrolling sideways inside its own container on phones.
 * The variant gives the columns; the rows come ready as words.
 */
@Component({
  selector: 'ht-report-table',
  templateUrl: './report-table.html',
  host: { class: 'contents' },
})
export class ReportTable {
  readonly variant = input(ReportKind.Staff);
  readonly rows = input.required<readonly ReportTableRow[]>();

  protected readonly text = computed(() => REPORT_TABLE_TEXT[this.variant()]);
}
