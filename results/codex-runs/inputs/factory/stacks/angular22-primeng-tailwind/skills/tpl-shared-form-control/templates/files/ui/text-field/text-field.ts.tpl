import { Component, input } from '@angular/core';
import { InputText } from 'primeng/inputtext';
import { TextFieldType } from '@shared/models/text-field-type.enum';
import { BaseTextControl } from '../base-text-control/base-text-control';
import { FieldFrame } from '../field-frame/field-frame';

/** A text or e-mail field for Signal Forms: bind it with [formField] like a native input. */
@Component({
  selector: '__prefix__-text-field',
  imports: [InputText, FieldFrame],
  templateUrl: './text-field.html',
})
export class TextField extends BaseTextControl {
  readonly type = input(TextFieldType.Text);
}
