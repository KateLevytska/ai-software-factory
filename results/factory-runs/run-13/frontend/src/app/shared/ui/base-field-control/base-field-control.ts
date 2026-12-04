import { Directive, ModelSignal, computed, input, output } from '@angular/core';
import type { FormValueControl, ValidationError } from '@angular/forms/signals';
import { TEXT_CONTROL_TEXT } from '@shared/ui/base-text-control/base-text-control.constants';

let nextFieldId = 0;

/**
 * What every field of the design system shares whatever it holds (FE-FORM-03): the Signal Forms
 * contract — value, errors, touched, disabled, required, touch — and the label, the hint and the ids
 * that link the field to them. The label is the field's accessible name; an error shows once the
 * field is touched, under it, linked by `aria-describedby` (DEF-FLD-09, DEF-FLD-10). Text fields,
 * choices and the date range extend it and add only their control.
 */
@Directive()
export abstract class BaseFieldControl<T> implements FormValueControl<T> {
  abstract readonly value: ModelSignal<T>;
  readonly label = input.required<string>();
  readonly hint = input<string>();
  readonly errors = input<readonly ValidationError.WithOptionalFieldTree[]>([]);
  readonly touched = input(false);
  readonly disabled = input(false);
  readonly required = input(false);
  readonly touch = output<void>();

  private readonly baseId = `ht-field-${nextFieldId++}`;
  protected readonly ids = {
    input: this.baseId,
    hint: `${this.baseId}-hint`,
    error: `${this.baseId}-error`,
  };

  /** The words of the first error, only once the field is touched. */
  protected readonly errorText = computed(() => {
    const [first] = this.errors();
    return this.touched() && first ? (first.message ?? TEXT_CONTROL_TEXT.invalid) : null;
  });
  protected readonly isInvalid = computed(() => this.errorText() !== null);
  /** What explains the field: the error while there is one, else the hint. */
  protected readonly describedBy = computed(() => {
    if (this.isInvalid()) return this.ids.error;
    return this.hint() ? this.ids.hint : null;
  });
}
