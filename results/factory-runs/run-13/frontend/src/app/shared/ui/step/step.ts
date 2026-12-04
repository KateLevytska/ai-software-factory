import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { StepVariant } from '@shared/models/step-variant.enum';
import { Icon } from '@shared/ui/icon/icon';
import { STEP_PARTS } from './step.constants';

/**
 * A step of the change form (`ht-step`, UC-9): city → guests and dates → hotel → room, each opening
 * after the one before it. `variant`: open (default: its fields are the content), `done` (its value
 * is the content, its action — «Змінити» — the slot `action`) or `closed` (the content says what it
 * waits for). The number is the slot `number`, the heading the slot `title`. The host has no box of its own.
 */
@Component({
  selector: 'ht-step',
  imports: [Icon, NgTemplateOutlet],
  templateUrl: './step.html',
  host: { class: 'contents' },
})
export class Step {
  readonly variant = input(StepVariant.Open);

  protected readonly variants = StepVariant;
  protected readonly parts = computed(() => STEP_PARTS[this.variant()]);
}
