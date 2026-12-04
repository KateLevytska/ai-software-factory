import { Component, input, output, signal } from '@angular/core';
import { FormField, form, submit } from '@angular/forms/signals';
import type { AlertNotice } from '@shared/models/alert-notice.model';
import { ButtonType } from '@shared/models/button-type.enum';
import { Button } from '@shared/ui/button/button';
import { CodeStep } from '@shared/ui/code-step/code-step';
import { NameFields } from '@shared/ui/name-fields/name-fields';
import { NewPassword } from '@shared/ui/new-password/new-password';
import { NoticeAlert } from '@shared/ui/notice-alert/notice-alert';
import { TextField } from '@shared/ui/text-field/text-field';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { validateCode } from '@shared/validators/code.validator';
import { validateEmail } from '@shared/validators/email.validator';
import { findServerRefusal } from '@shared/validators/find-server-refusal.util';
import { PersonNameField } from '@shared/validators/person-name-field.enum';
import { validatePersonName } from '@shared/validators/person-name.validator';
import { validatePassword } from '@shared/validators/password.validator';
import { validatePasswordConfirmation } from '@shared/validators/password-confirmation.validator';
import { validateFieldRefusals } from '@shared/validators/validate-field-refusals.validator';
import { validateServerRefusal } from '@shared/validators/validate-server-refusal.validator';
import { CODE_STEP_TEXT } from '@shared/models/code-step.constants';
import { INVITATION_FORM_TEXT } from '../../models/invitation.constants';
import {
  EMPTY_INVITATION_FORM,
  type InvitationFormModel,
  type InvitationRefusals,
} from '../../models/invitation-form.model';

/**
 * The invitation form (`invitation.html`): an alert for a failed request, the e-mail with the code of
 * the letter, the names, the password with its requirements and confirmation, and «Прийняти» — the
 * main action, enabled only while every field is valid and busy while the request runs (DEF-FLD-10).
 * Every field is checked before anything is sent (BKG-AUTH-002, BKG-AUTH-003, DEF-ACC-06, DEF-ACC-07).
 * It emits the valid values and, for a new code, the e-mail once it is valid; the requests are the
 * page's (FE-SPLIT-01).
 */
@Component({
  selector: 'ht-invitation-form',
  imports: [Button, CodeStep, FormField, NameFields, NewPassword, NoticeAlert, TextField],
  templateUrl: './invitation-form.html',
  host: { class: 'contents' },
})
export class InvitationForm {
  /** The request runs: the main action is busy and sends nothing twice. */
  readonly pending = input(false);
  /** A new code is being sent. */
  readonly resending = input(false);
  /** What the alert over the form says of a failed request; none while there is no failure. */
  readonly failure = input<AlertNotice | null>(null);
  /** The server did not accept the code that was sent last. */
  readonly codeRefused = input(false);
  /** The alert in the code step: a new code sent or its request failed; none while there is nothing to say. */
  readonly codeNotice = input<AlertNotice | null>(null);
  /** The fields the server refused, each with the value sent and its error: shown at the field until it changes (FE-ERR-03). */
  readonly refusals = input<InvitationRefusals>({});
  readonly submitted = output<InvitationFormModel>();
  readonly resendRequested = output<string>();

  protected readonly text = INVITATION_FORM_TEXT;
  protected readonly codeText = CODE_STEP_TEXT;
  protected readonly submitType = ButtonType.Submit;
  protected readonly model = signal<InvitationFormModel>(EMPTY_INVITATION_FORM);
  /** The code of the last request, to know whether a refused code has changed since. */
  private readonly sentCode = signal<string | null>(null);
  protected readonly invitationForm = form(this.model, path => {
    validateEmail(path.email);
    validateCode(path.code);
    validatePersonName(path.firstName, PersonNameField.First);
    validatePersonName(path.lastName, PersonNameField.Last);
    validatePassword(path.password);
    validatePasswordConfirmation(path.confirmPassword, path.password);
    validateFieldRefusals(
      {
        email: path.email,
        password: path.password,
        firstName: path.firstName,
        lastName: path.lastName,
      },
      this.refusals
    );
    validateServerRefusal(path.code, () =>
      findServerRefusal(
        this.sentCode() ?? undefined,
        this.codeRefused() ? AccountErrorKind.CodeRefused : undefined
      )
    );
  });

  /** `submit` marks every field touched, so an invalid form shows its errors; only valid values go out. */
  protected async onSubmit(): Promise<void> {
    await submit(this.invitationForm, async () => {
      this.sentCode.set(this.model().code);
      this.submitted.emit(this.model());
      return undefined;
    });
  }

  /** A new code goes to the e-mail entered: without a valid one the e-mail shows its error instead. It replaces the earlier code, so the refusal of that no longer applies. */
  protected onResend(): void {
    if (this.invitationForm.email().invalid()) {
      this.invitationForm.email().markAsTouched();
      return;
    }
    this.sentCode.set(null);
    this.resendRequested.emit(this.model().email);
  }
}
