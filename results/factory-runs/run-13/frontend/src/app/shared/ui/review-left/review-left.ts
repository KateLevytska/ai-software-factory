import { Component } from '@angular/core';
import { Icon } from '@shared/ui/icon/icon';
import { REVIEW_LEFT_TEXT } from './review-left.constants';

/**
 * «Відгук залишено» with a check mark (`ht-review-left`): what takes the place of the «Відгук» action
 * once a review is sent (BKG-REV-001). Text, not a control.
 */
@Component({
  selector: 'ht-review-left',
  imports: [Icon],
  templateUrl: './review-left.html',
  host: { class: 'contents' },
})
export class ReviewLeft {
  protected readonly text = REVIEW_LEFT_TEXT;
}
