import { Component, input, model, output } from '@angular/core';
import { BaseFieldControl } from '@shared/ui/base-field-control/base-field-control';
import { CodeField } from '@shared/ui/code-field/code-field';
import { CodeResend } from '@shared/ui/code-resend/code-resend';

/**
 * The step of the e-mail code (`ht-code-step`): an optional notice (slot `notice`), the code field,
 * the step's own action (slot `action`) and «Не отримали лист? Повторити». It is a form control: the
 * form binds it with [formField] and its value is the digits typed so far; the field's hint names the
 * e-mail the code went to, its error says why the code is not accepted.
 */
@Component({
  selector: 'ht-code-step',
  imports: [CodeField, CodeResend],
  templateUrl: './code-step.html',
  host: { class: 'contents' },
})
export class CodeStep extends BaseFieldControl<string> {
  readonly value = model('');
  /** A new code is being sent. */
  readonly resending = input(false);
  readonly resendRequested = output<void>();
}
