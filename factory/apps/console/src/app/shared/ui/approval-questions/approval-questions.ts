import { Component, input, output } from '@angular/core';
import { Button } from 'primeng/button';
import { APPROVAL_TEXT } from '@shared/models/approval.constants';
import type { QuestionAnswer, QuestionViewModel } from '@shared/models/approval.model';

/**
 * The questions of an approval card: options and a free answer for a product question,
 * two buttons per finding for a waiver (run-3, cases 5, 6, 19). What a question mentions
 * (a proposed task, a use case) is shown under it.
 */
@Component({
  selector: 'fc-approval-questions',
  imports: [Button],
  templateUrl: './approval-questions.html',
})
export class ApprovalQuestions {
  readonly questions = input.required<readonly QuestionViewModel[]>();
  /** A waiver card: each question is decided by one of two buttons. */
  readonly waiver = input(false);
  /** Makes the ids of the fields unique on a page with several cards. */
  readonly name = input.required<string>();
  readonly answered = output<QuestionAnswer>();
  readonly waived = output<QuestionAnswer>();

  protected readonly text = APPROVAL_TEXT;
}
