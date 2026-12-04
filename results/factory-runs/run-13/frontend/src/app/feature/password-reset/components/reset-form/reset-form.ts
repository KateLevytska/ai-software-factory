import { Component, computed, input, output, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { submitValidForm } from '@shared/utils/submit-valid-form.util';
import type { AlertNotice } from '@shared/models/alert-notice.model';
import { ACCOUNT_FIELD_TEXT } from '@shared/models/account-field.constants';
import { CODE_STEP_TEXT } from '@shared/models/code-step.constants';
import { ButtonType } from '@shared/models/button-type.enum';
import { Button } from '@shared/ui/button/button';
import { CodeStep } from '@shared/ui/code-step/code-step';
import { NewPassword } from '@shared/ui/new-password/new-password';
import { NoticeAlert } from '@shared/ui/notice-alert/notice-alert';
import { validateCode } from '@shared/validators/code.validator';
import { validatePassword } from '@shared/validators/password.validator';
import { validatePasswordConfirmation } from '@shared/validators/password-confirmation.validator';
import { validateServerRefusal } from '@shared/validators/validate-server-refusal.validator';
import {
  EMPTY_RESET_FORM,
  type ResetFormModel,
  type ResetRefusals,
} from '../../models/password-reset-form.model';
import { PASSWORD_RESET_TEXT } from '../../models/password-reset.constants';

/**
 * The second step of the reset (`password-reset.html` #code): the code of the e-mail with «Повторити»,
 * the new password with its requirements and confirmation, and «Зберегти» — enabled only while all
 * three are valid and busy while the request runs (DEF-FLD-10, BKG-AUTH-003, DEF-ACC-04). A code or a
 * password the server refused is marked at its field until it changes (FE-ERR-03). It emits the valid
 * values and leaves the requests to the page (FE-SPLIT-01).
 */
@Component({
  selector: 'ht-reset-form',
  imports: [Button, CodeStep, FormField, NewPassword, NoticeAlert],
  templateUrl: './reset-form.html',
  host: { class: 'contents' },
})
export class ResetForm {
  /** The e-mail the code went to: the hint names it, without saying whether it has an account (AC-2). */
  readonly email = input.required<string>();
  /** The new password is being saved: the action is busy and sends nothing twice. */
  readonly pending = input(false);
  /** A new code is being sent. */
  readonly resending = input(false);
  /** What the alert over the form says of a failed save; none while there is no failure. */
  readonly failure = input<AlertNotice | null>(null);
  /** The alert over the code: a new code sent or asking for it failed; none while there is nothing to say. */
  readonly notice = input<AlertNotice | null>(null);
  /** The code or password the server refused, with the value sent. */
  readonly refusals = input<ResetRefusals>({});
  readonly submitted = output<ResetFormModel>();
  readonly resendRequested = output<void>();

  protected readonly text = PASSWORD_RESET_TEXT;
  protected readonly codeLabel = CODE_STEP_TEXT.label;
  protected readonly passwordLabel = ACCOUNT_FIELD_TEXT.newPassword;
  protected readonly submitType = ButtonType.Submit;
  protected readonly hint = computed(() => PASSWORD_RESET_TEXT.codeHint(this.email()));
  protected readonly model = signal<ResetFormModel>(EMPTY_RESET_FORM);
  protected readonly resetForm = form(this.model, path => {
    validateServerRefusal(path.code, () => this.refusals().code ?? null);
    validateServerRefusal(path.password, () => this.refusals().password ?? null);
    validateCode(path.code);
    validatePassword(path.password);
    validatePasswordConfirmation(path.confirmPassword, path.password);
  });

  /** `submit` marks every field touched, so an invalid form shows its errors; only valid values go out. */
  protected async onSubmit(): Promise<void> {
    await submitValidForm(this.resetForm, () => this.submitted.emit(this.model()));
  }
}
