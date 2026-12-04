import { Component, computed, model } from '@angular/core';
import { FormField, disabled as setDisabled, form } from '@angular/forms/signals';
import { InputOtp } from 'primeng/inputotp';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { BaseFieldControl } from '../base-field-control/base-field-control';
import { CODE_FIELD_PARTS, CODE_FIELD_TEXT } from './code-field.constants';

/**
 * The verification code (`ht-code-field`, DEF-ACC-07): `accounts.confirmationCodeDigits` boxes, one
 * digit each, a PrimeNG `p-inputotp` drawn in the design's frame. The value is the digits typed so
 * far; a code pasted into a box fills all of them. The label names the group, each box is
 * «Цифра N»; the hint says where the code went.
 */
@Component({
  selector: 'ht-code-field',
  imports: [InputOtp, FormField],
  templateUrl: './code-field.html',
  host: { class: 'contents' },
})
export class CodeField extends BaseFieldControl<string> {
  readonly value = model('');

  protected readonly digits = PRODUCT_CONFIG.accounts.confirmationCodeDigits;
  protected readonly text = CODE_FIELD_TEXT;
  protected readonly parts = CODE_FIELD_PARTS;
  protected readonly pt = computed(() => ({
    root: { class: this.parts.group, role: 'group', 'aria-label': this.label() },
  }));
  protected readonly innerForm = form(this.value, path => {
    setDisabled(path, () => this.disabled());
  });
}
