import { Component, input, model, output } from '@angular/core';
import { FormField, disabled as setDisabled, form } from '@angular/forms/signals';
import type { FormCheckboxControl } from '@angular/forms/signals';
import { Checkbox as PrimeCheckbox } from 'primeng/checkbox';
import { Icon } from '@shared/ui/icon/icon';
import { CHECKBOX_PARTS } from './checkbox.constants';

/**
 * A box with its words (`ht-checkbox`): a PrimeNG `p-checkbox` inside a label, the words are the
 * content. Bind it with [formField] (Signal Forms checkbox contract: `checked`). The words of the
 * label are the box's accessible name; the box turns primary when chosen and shows the focus ring.
 */
@Component({
  selector: 'ht-checkbox',
  imports: [PrimeCheckbox, FormField, Icon],
  templateUrl: './checkbox.html',
  host: { class: 'contents' },
})
export class Checkbox implements FormCheckboxControl {
  private static nextId = 0;
  protected readonly inputId = `ht-checkbox-${Checkbox.nextId++}`;

  readonly checked = model(false);
  readonly disabled = input(false);
  readonly touch = output<void>();

  protected readonly parts = CHECKBOX_PARTS;
  protected readonly pt = {
    root: { class: CHECKBOX_PARTS.root },
    input: { class: CHECKBOX_PARTS.input },
    box: { class: CHECKBOX_PARTS.box },
  };
  protected readonly innerForm = form(this.checked, path => {
    setDisabled(path, () => this.disabled());
  });
}
