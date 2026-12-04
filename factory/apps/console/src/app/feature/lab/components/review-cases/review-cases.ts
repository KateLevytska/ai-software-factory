import { Component, computed, input } from '@angular/core';
import { ReviewCaseStatus } from '@contracts';
import type { LabView, ReviewCase } from '@contracts';
import { AGENT_ROLE_PRESENTATION } from '@shared/models/agent-role.constants';
import { ANALYTICS_TEXT } from '../../models/lab.constants';

const countStatus = (cases: readonly ReviewCase[], status: ReviewCaseStatus): number =>
  cases.filter(item => item.status === status).length;

/** Each reviewer's test cases: the findings the owner judged incorrect, open and fixed. */
@Component({
  selector: 'fc-review-cases',
  templateUrl: './review-cases.html',
})
export class ReviewCases {
  readonly entries = input.required<LabView['reviewCases']>();

  protected readonly text = ANALYTICS_TEXT;
  protected readonly reviewers = computed(() =>
    this.entries().map(entry => ({
      ...entry,
      label: AGENT_ROLE_PRESENTATION[entry.role].label,
      open: countStatus(entry.cases, ReviewCaseStatus.Open),
      fixed: countStatus(entry.cases, ReviewCaseStatus.Fixed),
    }))
  );
}
