import { Component, input, output, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { submitValidForm } from '@shared/utils/submit-valid-form.util';
import type { AlertNotice } from '@shared/models/alert-notice.model';
import { ButtonType } from '@shared/models/button-type.enum';
import { ACCOUNT_FIELD_TEXT } from '@shared/models/account-field.constants';
import { Button } from '@shared/ui/button/button';
import { NoticeAlert } from '@shared/ui/notice-alert/notice-alert';
import { TextField } from '@shared/ui/text-field/text-field';
import { validateEmail } from '@shared/validators/email.validator';
import {
  validateServerRefusal,
  type ServerRefusal,
} from '@shared/validators/validate-server-refusal.validator';
import { PASSWORD_RESET_TEXT } from '../../models/password-reset.constants';

/**
 * The first step of the reset (`password-reset.html` #email): the e-mail and «Надіслати» — enabled
 * only while the e-mail has the product's format and busy while the request runs (DEF-FLD-10,
 * BKG-AUTH-002). It emits the valid e-mail and leaves the request to the page (FE-SPLIT-01).
 */
@Component({
  selector: 'ht-email-step-form',
  imports: [Button, FormField, NoticeAlert, TextField],
  templateUrl: './email-step-form.html',
  host: { class: 'contents' },
})
export class EmailStepForm {
  /** The request runs: the action is busy and sends nothing twice. */
  readonly pending = input(false);
  /** What the alert over the form says of a failed request; none while there is no failure. */
  readonly failure = input<AlertNotice | null>(null);
  /** The e-mail the server refused, with the value sent: shown at the field until it changes (FE-ERR-03). */
  readonly refusal = input<ServerRefusal | null>(null);
  readonly submitted = output<string>();

  protected readonly text = PASSWORD_RESET_TEXT;
  protected readonly fieldText = ACCOUNT_FIELD_TEXT;
  protected readonly submitType = ButtonType.Submit;
  protected readonly model = signal({ email: '' });
  protected readonly emailForm = form(this.model, path => {
    validateEmail(path.email);
    validateServerRefusal(path.email, () => this.refusal());
  });

  /** `submit` marks the e-mail touched, so an invalid one shows its error; only a valid one goes out. */
  protected async onSubmit(): Promise<void> {
    await submitValidForm(this.emailForm, () => this.submitted.emit(this.model().email));
  }
}
