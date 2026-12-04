import { Component, computed, input, output } from '@angular/core';
import { ReportStatus, type BugReport } from '@contracts';
import { Button } from 'primeng/button';
import { DocLink } from '@shared/ui/doc-link/doc-link';
import { TASK_DETAILS_TEXT } from '../../models/task-details.constants';

/** Open defects first, then fixed, left at done and skipped ones. */
const STATUS_ORDER: readonly ReportStatus[] = [
  ReportStatus.Open,
  ReportStatus.Fixed,
  ReportStatus.Left,
  ReportStatus.Skipped,
];

/**
 * Every defect QA reported on a task, in every QA run (24.11): what was done, what was expected
 * and what happened, the test, its criterion and rule, and where it stands now.
 */
@Component({
  selector: 'fc-bug-reports',
  imports: [Button, DocLink],
  templateUrl: './bug-reports.html',
  host: { class: 'flex flex-col gap-3' },
})
export class BugReports {
  readonly bugs = input.required<readonly BugReport[]>();
  /** The id of the defect the person skips: QA changes its test instead. */
  readonly skipped = output<string>();

  protected readonly text = TASK_DETAILS_TEXT.bugs;
  protected readonly rows = computed(() =>
    [...this.bugs()]
      .sort((one, other) => STATUS_ORDER.indexOf(one.status) - STATUS_ORDER.indexOf(other.status))
      .map(bug => ({
        ...bug,
        isOpen: bug.status === ReportStatus.Open,
        statusLabel: this.text.status[bug.status],
        reportedIn: bug.reportedIn.join(', '),
      }))
  );
}
