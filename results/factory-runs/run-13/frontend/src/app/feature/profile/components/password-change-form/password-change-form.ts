import { Component, input, output, signal } from '@angular/core';
import { FormField, form, required } from '@angular/forms/signals';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { Button } from '@shared/ui/button/button';
import { Dialog } from '@shared/ui/dialog/dialog';
import { NewPassword } from '@shared/ui/new-password/new-password';
import { PasswordField } from '@shared/ui/password-field/password-field';
import { submitValidForm } from '@shared/utils/submit-valid-form.util';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { buildAccountError } from '@shared/validators/build-account-error.util';
import { validatePassword } from '@shared/validators/password.validator';
import { validatePasswordConfirmation } from '@shared/validators/password-confirmation.validator';
import { validateServerRefusal } from '@shared/validators/validate-server-refusal.validator';
import { PASSWORD_CHANGE_FORM_TEXT } from '../../models/password-change-form.constants';
import {
  EMPTY_PASSWORD_CHANGE_FORM,
  type PasswordChangeFormModel,
  type PasswordChangeRefusals,
} from '../../models/password-change-form.model';

/**
 * The dialog that changes the password (`profile.html` #dialog-password, DEF-ACC-05): the current
 * password, the new one with its requirements and its confirmation (BKG-AUTH-003, DEF-ACC-04) and
 * «Змінити» — enabled only while all three are valid, busy while the request runs (DEF-FLD-10). A
 * current password the server refused is marked at its field until it changes (FE-ERR-03). The page
 * opens it by showing it, makes the request and closes it; closing changes nothing (FE-SPLIT-04).
 */
@Component({
  selector: 'ht-password-change-form',
  imports: [Button, Dialog, FormField, NewPassword, PasswordField],
  templateUrl: './password-change-form.html',
  host: { class: 'contents' },
})
export class PasswordChangeForm {
  /** The request runs: the main action is busy and sends nothing twice. */
  readonly pending = input(false);
  /** The fields the server refused, with the value sent. */
  readonly refusals = input<PasswordChangeRefusals>({});
  readonly submitted = output<PasswordChangeFormModel>();
  /** The dialog was closed with ×, Escape, a click outside or «Скасувати». */
  readonly closed = output<void>();

  protected readonly text = PASSWORD_CHANGE_FORM_TEXT;
  protected readonly secondary = ButtonVariant.Secondary;
  protected readonly model = signal<PasswordChangeFormModel>(EMPTY_PASSWORD_CHANGE_FORM);
  protected readonly passwordForm = form(this.model, path => {
    validateServerRefusal(path.currentPassword, () => this.refusals().currentPassword ?? null);
    validateServerRefusal(path.password, () => this.refusals().password ?? null);
    required(path.currentPassword, {
      error: buildAccountError(AccountErrorKind.PasswordRequired),
    });
    validatePassword(path.password);
    validatePasswordConfirmation(path.confirmPassword, path.password);
  });

  /** `submit` marks every field touched, so an invalid form shows its errors; only valid values go out. */
  protected async onSubmit(): Promise<void> {
    await submitValidForm(this.passwordForm, () => this.submitted.emit(this.model()));
  }

  protected onOpenChange(open: boolean): void {
    if (!open) this.closed.emit();
  }
}
