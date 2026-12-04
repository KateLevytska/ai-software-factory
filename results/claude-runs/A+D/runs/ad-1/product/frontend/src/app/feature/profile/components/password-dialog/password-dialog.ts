import { Component, input, model, output, signal } from '@angular/core';
import { FormField, form, required, submit } from '@angular/forms/signals';
import { ButtonDirective } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { PasswordChangeInput } from '@shared/api/generated/api-models';
import { CONFIRM_MESSAGES, PASSWORD_MESSAGES } from '@shared/models/form-messages.constants';
import { AlertMessage } from '@shared/ui/alert-message/alert-message';
import { PasswordField } from '@shared/ui/password-field/password-field';
import {
  applyPasswordMatchRules,
  applyPasswordRules,
} from '@shared/validators/credentials.validator';
import { PROFILE_TEXT } from '../../models/profile.constants';

/**
 * A new password needs the current one, then the new one and its confirmation (DEF-ACC-05). The page
 * creates it on each opening, so no password stays in a closed form.
 */
@Component({
  selector: 'ht-password-dialog',
  imports: [FormField, ButtonDirective, Dialog, PasswordField, AlertMessage],
  template: `
    <p-dialog
      [(visible)]="visible"
      [modal]="true"
      [header]="text.passwordTitle"
      styleClass="w-full max-w-md"
      appendTo="body"
    >
      <form
        class="flex flex-col gap-4 bg-canvas on-canvas"
        novalidate
        (submit)="$event.preventDefault(); save()"
      >
        <ht-password-field
          [formField]="passwordForm.currentPassword"
          [label]="text.currentPassword"
          autocomplete="current-password"
        />
        <ht-password-field
          [formField]="passwordForm.password"
          [label]="text.newPassword"
          [showRequirements]="true"
          autocomplete="new-password"
        />
        <ht-password-field
          [formField]="passwordForm.confirmPassword"
          [label]="text.confirmPassword"
          [showMatch]="true"
          autocomplete="new-password"
        />
        <ht-alert-message [text]="message()" />
        <div class="flex justify-end gap-3">
          <button pButton type="button" [outlined]="true" (click)="visible.set(false)">
            {{ text.close }}
          </button>
          <button
            pButton
            type="submit"
            [loading]="busy()"
            [disabled]="busy() || passwordForm().invalid()"
          >
            {{ text.save }}
          </button>
        </div>
      </form>
    </p-dialog>
  `,
})
export class PasswordDialog {
  readonly visible = model(false);
  readonly busy = input(false);
  readonly message = input<string | null>(null);
  readonly saved = output<PasswordChangeInput>();

  protected readonly text = PROFILE_TEXT;
  protected readonly model = signal({ currentPassword: '', password: '', confirmPassword: '' });
  protected readonly passwordForm = form(this.model, fields => {
    required(fields.currentPassword, { message: PASSWORD_MESSAGES.required });
    applyPasswordRules(fields.password, PASSWORD_MESSAGES);
    applyPasswordMatchRules(fields.confirmPassword, fields.password, CONFIRM_MESSAGES);
  });

  protected async save(): Promise<void> {
    await submit(this.passwordForm, async () => {
      this.saved.emit(this.model());
      return undefined;
    });
  }
}
