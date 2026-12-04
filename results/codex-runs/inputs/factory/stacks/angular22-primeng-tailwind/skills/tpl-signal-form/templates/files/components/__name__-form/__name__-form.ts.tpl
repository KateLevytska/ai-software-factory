import { Component, input, linkedSignal, output } from '@angular/core';
import { FormField, form, required, submit } from '@angular/forms/signals';
import { Button } from 'primeng/button';
import { TextField } from '@shared/ui/text-field/text-field';
import { EMPTY___NAME___FORM, __Name__FormModel } from '../../models/__name__-form.model';
import { __NAME___FORM_TEXT } from '../../models/__name__-form.constants';

/** Presentational form; emits a valid model and leaves the request to the page (FE-FORM-01). */
@Component({
  selector: '__prefix__-__name__-form',
  imports: [FormField, Button, TextField],
  templateUrl: './__name__-form.html',
})
export class __Name__Form {
  readonly initialValue = input<__Name__FormModel>(EMPTY___NAME___FORM);
  readonly submitted = output<__Name__FormModel>();

  protected readonly text = __NAME___FORM_TEXT;
  protected readonly model = linkedSignal(() => this.initialValue());
  protected readonly __nameCamel__Form = form(this.model, fields => {
    required(fields.title, { message: __NAME___FORM_TEXT.titleRequired });
  });

  protected async onSubmit(): Promise<void> {
    await submit(this.__nameCamel__Form, async () => {
      this.submitted.emit(this.model());
      return undefined;
    });
  }
}
