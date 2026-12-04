import { Component, input, model, output } from '@angular/core';
import type { FormValueControl } from '@angular/forms/signals';
import { SEGMENTED_FIELD_PARTS } from './segmented-field.constants';

/**
 * Two choices of one value as a pair of buttons (`ht-segmented-field`) for Signal Forms: the chosen
 * one is `aria-pressed` and filled, the other outlined. The words of the two buttons are the slots
 * `first` and `second`; `firstValue` and `secondValue` are what the value becomes; the label names
 * the group for screen readers.
 */
@Component({
  selector: 'ht-segmented-field',
  templateUrl: './segmented-field.html',
  host: { class: 'contents' },
})
export class SegmentedField<T extends string> implements FormValueControl<T> {
  readonly value = model.required<T>();
  readonly label = input.required<string>();
  readonly firstValue = input.required<T>();
  readonly secondValue = input.required<T>();
  readonly touch = output<void>();

  protected readonly parts = SEGMENTED_FIELD_PARTS;

  protected choose(choice: T): void {
    this.value.set(choice);
    this.touch.emit();
  }
}
