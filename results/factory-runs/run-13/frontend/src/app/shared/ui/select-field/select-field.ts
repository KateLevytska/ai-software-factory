import { Component, computed, model, viewChild } from '@angular/core';
import { FormField, disabled as setDisabled, form } from '@angular/forms/signals';
import { Select } from 'primeng/select';
import { Icon } from '@shared/ui/icon/icon';
import { BaseChoiceField } from '../base-choice-field/base-choice-field';

/**
 * A choice from a closed list for Signal Forms (`ht-select-field`): a PrimeNG `p-select` in the
 * design's frame, with its hint and error line (DEF-FORM-01). The value is the chosen option's
 * `value`, or null; only an option of the list can be chosen. With `filter` a search field narrows a
 * long list; options may carry an icon and a group. The label names the field and is its words while
 * nothing is chosen (DEF-DS-04). The keyboard is the library's: Enter, Space or the arrows open it,
 * the arrows move, Enter chooses, Escape closes.
 */
@Component({
  selector: 'ht-select-field',
  imports: [Select, FormField, Icon],
  templateUrl: './select-field.html',
  host: { class: 'contents' },
})
export class SelectField extends BaseChoiceField<string | null> {
  readonly value = model<string | null>(null);

  protected readonly multiple = false;
  protected readonly library = viewChild(Select);
  protected readonly isEmpty = computed(() => this.value() === null);
  protected readonly innerForm = form(this.value, path => {
    setDisabled(path, () => this.disabled());
  });
}
