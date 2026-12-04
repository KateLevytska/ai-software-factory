import { Directive, input, model } from '@angular/core';
import { BaseFieldControl } from '@shared/ui/base-field-control/base-field-control';

/**
 * What every text field of the design system shares (FE-FORM-03): a string value, the browser's
 * `autocomplete` and the input's reading of what is typed, on top of the label, the hint and the
 * errors of every field (`BaseFieldControl`). Text, password and text-area fields extend it and add
 * only their input. A field is touched as soon as it is changed, not only when it is left
 * (DEF-FLD-10), so the person sees why the main action is off while still typing.
 */
@Directive()
export abstract class BaseTextControl extends BaseFieldControl<string> {
  readonly value = model('');
  readonly autocomplete = input<string>();

  protected onInput(event: Event): void {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) return;
    this.value.set(target.value);
    this.touch.emit();
  }
}
