import { Component, input } from '@angular/core';
import type { ReportItem } from '@contracts';
import { DocLink } from '@shared/ui/doc-link/doc-link';
import { TASK_DETAILS_TEXT } from '../../models/task-details.constants';

/** One finding of the review or QA report: where it comes from, its rule, file and text. */
@Component({
  selector: 'fc-report-item',
  imports: [DocLink],
  templateUrl: './report-item.html',
  host: { class: 'flex flex-col gap-1' },
})
export class ReportItemView {
  readonly item = input.required<ReportItem>();

  protected readonly text = TASK_DETAILS_TEXT.report;
}
