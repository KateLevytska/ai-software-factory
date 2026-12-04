import { Component, input, output } from '@angular/core';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { CHANGE_FORM_TEXT } from '@shared/models/change-form.constants';
import type { ChangeStepWords } from '@shared/models/change-step-words.model';
import { StepVariant } from '@shared/models/step-variant.enum';
import { Button } from '@shared/ui/button/button';
import { Step } from '@shared/ui/step/step';

/**
 * One step of a change form in the design system's `ht-step`: its number and heading, its fields as
 * the content while it is open, its value and «Змінити» (which asks the page to open it again) once
 * done, and what it waits for while closed. The customer's form and the front desk's number their
 * steps differently, so the page says the number.
 */
@Component({
  selector: 'ht-change-step',
  imports: [Button, Step],
  templateUrl: './change-step.html',
  host: { class: 'contents' },
})
export class ChangeStepView {
  readonly number = input.required<number>();
  readonly words = input.required<ChangeStepWords>();
  readonly variant = input.required<StepVariant>();
  /** What the step holds, in words, shown once it is done. */
  readonly value = input('');
  readonly reopened = output();

  protected readonly text = CHANGE_FORM_TEXT;
  protected readonly variants = StepVariant;
  protected readonly textVariant = ButtonVariant.Text;
}
