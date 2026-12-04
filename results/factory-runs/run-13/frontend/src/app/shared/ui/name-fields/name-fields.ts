import { Component, input } from '@angular/core';
import { FormField, type FieldTree } from '@angular/forms/signals';
import { ACCOUNT_FIELD_TEXT } from '@shared/models/account-field.constants';
import { TextFieldType } from '@shared/models/text-field-type.enum';
import { TextField } from '@shared/ui/text-field/text-field';

/**
 * First name and last name side by side from `sm`, one under the other on a phone, tops aligned, each
 * with an example name as its hint (`ht-name-fields`, DEF-ACC-06). The form gives the two fields of
 * its model; each is bound to a shared text field, which shows the errors once it is touched.
 */
@Component({
  selector: 'ht-name-fields',
  imports: [FormField, TextField],
  templateUrl: './name-fields.html',
  host: { class: 'contents' },
})
export class NameFields {
  readonly firstName = input.required<FieldTree<string>>();
  readonly lastName = input.required<FieldTree<string>>();

  protected readonly text = ACCOUNT_FIELD_TEXT;
  protected readonly textType = TextFieldType.Text;
}
