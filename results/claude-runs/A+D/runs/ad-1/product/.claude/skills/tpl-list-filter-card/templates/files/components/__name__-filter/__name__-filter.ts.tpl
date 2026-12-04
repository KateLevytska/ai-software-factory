import { Component, input, linkedSignal, output } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { Button } from 'primeng/button';
import { TextField } from '@shared/ui/text-field/text-field';
import { __NAME___LIST_TEXT } from '../../models/__name__-list.constants';
import { EMPTY___NAME___FILTER, __Name__FilterValue } from '../../models/__name__-list.model';

/** Filter form for the __name__ list; emits the applied filter (FE-SPLIT-02, FE-FORM-01). */
@Component({
  selector: '__prefix__-__name__-filter',
  imports: [FormField, Button, TextField],
  templateUrl: './__name__-filter.html',
})
export class __Name__Filter {
  readonly value = input<__Name__FilterValue>(EMPTY___NAME___FILTER);
  readonly applied = output<__Name__FilterValue>();

  protected readonly text = __NAME___LIST_TEXT;
  protected readonly model = linkedSignal(() => this.value());
  protected readonly filterForm = form(this.model);

  protected apply(): void {
    this.applied.emit(this.model());
  }
}
