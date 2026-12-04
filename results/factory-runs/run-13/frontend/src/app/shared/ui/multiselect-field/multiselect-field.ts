import { Component, computed, model, viewChild } from '@angular/core';
import { FormField, disabled as setDisabled, form } from '@angular/forms/signals';
import { MultiSelect } from 'primeng/multiselect';
import { Icon } from '@shared/ui/icon/icon';
import { BaseChoiceField } from '../base-choice-field/base-choice-field';

/**
 * Several values from a closed list for Signal Forms (`ht-multiselect-field`): a PrimeNG
 * `p-multiselect` in the design's frame, with its hint and error line (DEF-FORM-01). The value is
 * the `value`s of the chosen options; each row shows a check mark once chosen and the option's icon.
 * The label names the field and is its words while nothing is chosen (DEF-DS-04); the chosen labels
 * show in it, comma-separated. The keyboard is the library's.
 */
@Component({
  selector: 'ht-multiselect-field',
  imports: [MultiSelect, FormField, Icon],
  templateUrl: './multiselect-field.html',
  host: { class: 'contents' },
})
export class MultiselectField extends BaseChoiceField<string[]> {
  readonly value = model<string[]>([]);

  protected readonly multiple = true;
  protected readonly library = viewChild(MultiSelect);
  protected readonly isEmpty = computed(() => this.value().length === 0);
  /** The values chosen, to read a row's state by its value. */
  protected readonly chosen = computed(() =>
    Object.fromEntries(this.value().map(chosenValue => [chosenValue, true]))
  );
  protected readonly innerForm = form(this.value, path => {
    setDisabled(path, () => this.disabled());
  });
}
