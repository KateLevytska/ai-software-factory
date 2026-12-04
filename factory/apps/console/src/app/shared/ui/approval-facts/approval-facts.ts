import { Component, input } from '@angular/core';
import type { ApprovalFact } from '@contracts';

/** The facts of an approval card: each group folds open, the first one open. */
@Component({
  selector: 'fc-approval-facts',
  templateUrl: './approval-facts.html',
})
export class ApprovalFacts {
  readonly facts = input.required<readonly ApprovalFact[]>();
}
