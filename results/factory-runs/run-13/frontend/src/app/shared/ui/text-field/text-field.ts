import { Component, input } from '@angular/core';
import { InputText } from 'primeng/inputtext';
import { TextFieldType } from '@shared/models/text-field-type.enum';
import { BaseTextControl } from '../base-text-control/base-text-control';
import { TEXT_FIELD_PARTS } from './text-field.constants';

/**
 * A single-line text, e-mail or phone field for Signal Forms (`ht-text-field`): a PrimeNG `pInputText`
 * in the design's frame, with its hint and error line. Bind it with [formField]; the label names the
 * field and shows inside it while it is empty (DEF-DS-04).
 */
@Component({
  selector: 'ht-text-field',
  imports: [InputText],
  templateUrl: './text-field.html',
  host: { class: 'contents' },
})
export class TextField extends BaseTextControl {
  readonly type = input(TextFieldType.Email);

  protected readonly parts = TEXT_FIELD_PARTS;
}
