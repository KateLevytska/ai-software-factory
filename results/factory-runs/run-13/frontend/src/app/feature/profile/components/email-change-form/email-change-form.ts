import { Component, input, output, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { Button } from '@shared/ui/button/button';
import { Dialog } from '@shared/ui/dialog/dialog';
import { TextField } from '@shared/ui/text-field/text-field';
import { TextFieldType } from '@shared/models/text-field-type.enum';
import { submitValidForm } from '@shared/utils/submit-valid-form.util';
import { validateEmail } from '@shared/validators/email.validator';
import {
  validateServerRefusal,
  type ServerRefusal,
} from '@shared/validators/validate-server-refusal.validator';
import { EMAIL_CHANGE_FORM_TEXT } from '../../models/email-change-form.constants';
import {
  EMPTY_EMAIL_CHANGE_FORM,
  type EmailChangeFormModel,
} from '../../models/email-change-form.model';

/**
 * The first step of the change of e-mail (`profile.html` #dialog-email, UC-12): the new e-mail,
 * checked by the product's format before anything is sent (BKG-AUTH-002) and «Надіслати», enabled only
 * while it is valid and busy while the request runs (DEF-FLD-10). An e-mail the server says has an
 * account is marked at the field until it changes (FE-ERR-03). The page opens it by showing it, makes
 * the request and closes it; closing changes nothing (FE-SPLIT-04).
 */
@Component({
  selector: 'ht-email-change-form',
  imports: [Button, Dialog, FormField, TextField],
  templateUrl: './email-change-form.html',
  host: { class: 'contents' },
})
export class EmailChangeForm {
  /** The request runs: the main action is busy and sends nothing twice. */
  readonly pending = input(false);
  /** The e-mail the server refused, with the value sent; none while nothing was refused. */
  readonly refusal = input<ServerRefusal | null>(null);
  readonly submitted = output<EmailChangeFormModel>();
  /** The dialog was closed with ×, Escape, a click outside or «Скасувати». */
  readonly closed = output<void>();

  protected readonly text = EMAIL_CHANGE_FORM_TEXT;
  protected readonly secondary = ButtonVariant.Secondary;
  protected readonly fieldType = TextFieldType.Email;
  protected readonly model = signal<EmailChangeFormModel>(EMPTY_EMAIL_CHANGE_FORM);
  protected readonly emailForm = form(this.model, path => {
    validateServerRefusal(path.email, () => this.refusal());
    validateEmail(path.email);
  });

  /** `submit` marks the e-mail touched, so a malformed one shows its error; only a valid one goes out. */
  protected async onSubmit(): Promise<void> {
    await submitValidForm(this.emailForm, () => this.submitted.emit(this.model()));
  }
}
