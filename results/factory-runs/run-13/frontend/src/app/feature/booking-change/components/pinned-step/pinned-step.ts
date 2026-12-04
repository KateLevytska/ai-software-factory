import { Component, input } from '@angular/core';
import { Icon } from '@shared/ui/icon/icon';
import { Step } from '@shared/ui/step/step';
import { StepVariant } from '@shared/models/step-variant.enum';
import { PINNED_STEP_TEXT } from './pinned-step.constants';

/**
 * A step of a cascade form whose value is fixed for the person (`ht-step` done, with a lock and
 * «Закріплено» instead of «Змінити»): the hotel of a booking at the front desk (BKG-DESK-001).
 */
@Component({
  selector: 'ht-pinned-step',
  imports: [Icon, Step],
  templateUrl: './pinned-step.html',
  host: { class: 'contents' },
})
export class PinnedStep {
  readonly title = input.required<string>();
  readonly value = input.required<string>();

  protected readonly text = PINNED_STEP_TEXT;
  protected readonly done = StepVariant.Done;
}
