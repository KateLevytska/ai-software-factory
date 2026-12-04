import { Component, computed, input, output } from '@angular/core';
import { ReportStatus, type ReportItem } from '@contracts';
import { Button } from 'primeng/button';
import { TASK_DETAILS_TEXT } from '../../models/task-details.constants';
import { ReportItemView } from '../report-item/report-item';

/** The statuses shown under the open findings, each folded. */
const HISTORY: readonly Exclude<ReportStatus, ReportStatus.Open>[] = [
  ReportStatus.Fixed,
  ReportStatus.Left,
  ReportStatus.Skipped,
];

const listWithStatus = (items: readonly ReportItem[], status: ReportStatus): ReportItem[] =>
  items.filter(item => item.status === status);

/**
 * The review and QA findings of a task (run-4). The open ones come first, each with Skip; fixed,
 * skipped and left-at-done ones leave them for a folded history (24.11).
 */
@Component({
  selector: 'fc-task-report',
  imports: [Button, ReportItemView],
  templateUrl: './task-report.html',
  host: { class: 'flex flex-col gap-2' },
})
export class TaskReport {
  readonly items = input.required<readonly ReportItem[]>();
  /** The id of the finding the person skips. */
  readonly skipped = output<string>();

  protected readonly text = TASK_DETAILS_TEXT.report;
  protected readonly open = computed(() => listWithStatus(this.items(), ReportStatus.Open));
  protected readonly history = computed(() => {
    const items = this.items();
    return HISTORY.map(status => ({
      status,
      label: this.text.history[status],
      items: listWithStatus(items, status),
    })).filter(group => group.items.length > 0);
  });
}
