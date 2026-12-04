import { Component, inject, signal } from '@angular/core';
import { FormField, form, submit } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { Button } from 'primeng/button';
import { RequestState } from '@core/errors/request-state';
import { AppRoute } from '@core/routing/app-route.enum';
import {
  CONFIRM_MESSAGES,
  EMAIL_HINT,
  EMAIL_MESSAGES,
  PASSWORD_MESSAGES,
} from '@shared/models/form-messages.constants';
import { TextFieldType } from '@shared/models/text-field-type.enum';
import { AccountService } from '@shared/services/account-service/account-service';
import { ToastService } from '@shared/services/toast-service/toast-service';
import { AuthLayout } from '@shared/ui/auth-layout/auth-layout';
import { FormAlert } from '@shared/ui/form-alert/form-alert';
import { PasswordField } from '@shared/ui/password-field/password-field';
import { TextField } from '@shared/ui/text-field/text-field';
import { applyCodeRules } from '@shared/validators/contact.validator';
import {
  applyEmailRules,
  applyPasswordMatchRules,
  applyPasswordRules,
} from '@shared/validators/credentials.validator';
import { FORGOT_PASSWORD_TEXT } from './models/forgot-password.constants';
import { buildRouteCommands } from '@core/routing/build-route-commands.util';

/** A forgotten password: a code to the e-mail, then a new password with its confirmation (DEF-ACC-08). */
@Component({
  selector: 'ht-forgot-password-page',
  imports: [FormField, RouterLink, Button, AuthLayout, TextField, PasswordField, FormAlert],
  templateUrl: './forgot-password-page.html',
})
export class ForgotPasswordPage {
  private readonly account = inject(AccountService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly text = FORGOT_PASSWORD_TEXT;
  protected readonly emailHint = EMAIL_HINT;
  protected readonly fieldType = TextFieldType;
  protected readonly route = AppRoute;
  protected readonly request = new RequestState();
  protected readonly codeSentTo = signal<string | null>(null);
  protected readonly model = signal({ email: '', code: '', password: '', confirmPassword: '' });
  protected readonly emailForm = form(this.model, fields =>
    applyEmailRules(fields.email, EMAIL_MESSAGES)
  );
  protected readonly resetForm = form(this.model, fields => {
    applyEmailRules(fields.email, EMAIL_MESSAGES);
    applyCodeRules(fields.code);
    applyPasswordRules(fields.password, PASSWORD_MESSAGES);
    applyPasswordMatchRules(fields.confirmPassword, fields.password, CONFIRM_MESSAGES);
  });

  protected async sendCode(): Promise<void> {
    await submit(this.emailForm, async () => {
      const { email } = this.model();
      this.request.run(this.account.sendResetCode(email), {
        texts: { fallback: FORGOT_PASSWORD_TEXT.failure },
        done: () => this.codeSentTo.set(email),
      });
      return undefined;
    });
  }

  protected async reset(): Promise<void> {
    await submit(this.resetForm, async () => {
      this.request.run(this.account.resetPassword(this.model()), {
        texts: { fallback: FORGOT_PASSWORD_TEXT.failure },
        done: () => {
          this.toast.showSuccess(FORGOT_PASSWORD_TEXT.done);
          void this.router.navigate(buildRouteCommands(AppRoute.Login));
        },
      });
      return undefined;
    });
  }
}
