import { Component, input, output, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { submitValidForm } from '@shared/utils/submit-valid-form.util';
import { AppRoute } from '@core/routing/app-route.enum';
import { ButtonType } from '@shared/models/button-type.enum';
import { Button } from '@shared/ui/button/button';
import { Link } from '@shared/ui/link/link';
import { NoticeAlert } from '@shared/ui/notice-alert/notice-alert';
import { PasswordField } from '@shared/ui/password-field/password-field';
import { TextField } from '@shared/ui/text-field/text-field';
import { findServerRefusal } from '@shared/validators/find-server-refusal.util';
import { validateEmail } from '@shared/validators/email.validator';
import { validatePassword } from '@shared/validators/password.validator';
import {
  validateServerRefusal,
  type ServerRefusal,
} from '@shared/validators/validate-server-refusal.validator';
import { SIGN_IN_FORM_TEXT } from '../../models/sign-in-form.constants';
import {
  EMPTY_SIGN_IN_FORM,
  SERVER_REFUSAL_KIND,
  SignInFormModel,
} from '../../models/sign-in-form.model';
import type { SignInFailure } from '../../models/sign-in-failure.model';

/**
 * The sign-in form (`login.html`): an alert for a failed request, the e-mail and the password — both
 * checked before anything is sent (BKG-AUTH-002, BKG-AUTH-003) —, «Забули пароль?» and «Увійти», the
 * main action, enabled only while both fields are valid and busy while the request runs (DEF-FLD-10).
 * It emits the valid values and leaves the request to the page (FE-SPLIT-01).
 */
@Component({
  selector: 'ht-sign-in-form',
  imports: [Button, FormField, Link, NoticeAlert, PasswordField, TextField],
  templateUrl: './sign-in-form.html',
  host: { class: 'contents' },
})
export class SignInForm {
  /** The request runs: the main action is busy and sends nothing twice. */
  readonly pending = input(false);
  /** What the alert over the form says of a failed request; none while there is no failure. */
  readonly failure = input<SignInFailure | null>(null);
  /** The fields the server refused, by name: shown at their field until it changes (FE-ERR-03). */
  readonly fieldErrors = input<Readonly<Record<string, string>>>({});
  readonly submitted = output<SignInFormModel>();

  protected readonly text = SIGN_IN_FORM_TEXT;
  protected readonly submitType = ButtonType.Submit;
  protected readonly resetLink = ['/', AppRoute.PasswordReset];
  protected readonly model = signal<SignInFormModel>(EMPTY_SIGN_IN_FORM);
  /** The values of the last request, to know whether a refused field has changed since. */
  private readonly sent = signal<SignInFormModel | null>(null);
  protected readonly signInForm = form(this.model, path => {
    validateEmail(path.email);
    validatePassword(path.password);
    validateServerRefusal(path.email, () => this.findRefusal('email'));
    validateServerRefusal(path.password, () => this.findRefusal('password'));
  });

  /** `submit` marks every field touched, so an invalid form shows its errors; only valid values go out. */
  protected async onSubmit(): Promise<void> {
    await submitValidForm(this.signInForm, () => {
      this.sent.set(this.model());
      this.submitted.emit(this.model());
    });
  }

  private findRefusal(field: keyof SignInFormModel): ServerRefusal | null {
    return findServerRefusal(
      this.sent()?.[field],
      this.fieldErrors()[field] ? SERVER_REFUSAL_KIND[field] : undefined
    );
  }
}
