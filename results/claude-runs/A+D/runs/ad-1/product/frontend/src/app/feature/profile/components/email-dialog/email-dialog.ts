import { Component, input, model, output, signal } from '@angular/core';
import { FormField, form, submit } from '@angular/forms/signals';
import { ButtonDirective } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { EMAIL_HINT, EMAIL_MESSAGES } from '@shared/models/form-messages.constants';
import { TextFieldType } from '@shared/models/text-field-type.enum';
import { AlertMessage } from '@shared/ui/alert-message/alert-message';
import { TextField } from '@shared/ui/text-field/text-field';
import { applyCodeRules } from '@shared/validators/contact.validator';
import { applyEmailRules } from '@shared/validators/credentials.validator';
import { PROFILE_TEXT } from '../../models/profile.constants';

/** A new e-mail: a code goes to it, and the e-mail changes only once the code is entered (DEF-ACC-09). */
@Component({
  selector: 'ht-email-dialog',
  imports: [FormField, ButtonDirective, Dialog, TextField, AlertMessage],
  templateUrl: './email-dialog.html',
})
export class EmailDialog {
  readonly visible = model(false);
  /** The address a code went to; the dialog then asks for the code. */
  readonly sentTo = input<string | null>(null);
  readonly busy = input(false);
  readonly message = input<string | null>(null);
  readonly codeRequested = output<string>();
  readonly codeEntered = output<string>();

  protected readonly text = PROFILE_TEXT;
  protected readonly fieldType = TextFieldType;
  protected readonly emailHint = EMAIL_HINT;
  protected readonly emailModel = signal({ email: '' });
  protected readonly emailForm = form(this.emailModel, fields =>
    applyEmailRules(fields.email, EMAIL_MESSAGES)
  );
  protected readonly codeModel = signal({ code: '' });
  protected readonly codeForm = form(this.codeModel, fields => applyCodeRules(fields.code));

  protected async askForCode(): Promise<void> {
    await submit(this.emailForm, async () => {
      this.codeRequested.emit(this.emailModel().email);
      return undefined;
    });
  }

  protected async confirm(): Promise<void> {
    await submit(this.codeForm, async () => {
      this.codeEntered.emit(this.codeModel().code);
      return undefined;
    });
  }
}
