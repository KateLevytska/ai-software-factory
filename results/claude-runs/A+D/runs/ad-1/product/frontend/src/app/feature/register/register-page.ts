import { Component, inject, input, signal } from '@angular/core';
import { HttpStatusCode } from '@angular/common/http';
import { FormField, form, submit } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { Button } from 'primeng/button';
import { SessionService } from '@core/auth/session-service/session-service';
import { RequestState } from '@core/errors/request-state';
import { AppRoute } from '@core/routing/app-route.enum';
import {
  CONFIRM_MESSAGES,
  EMAIL_HINT,
  EMAIL_MESSAGES,
  LAST_NAME_MESSAGES,
  NAME_MESSAGES,
  PASSWORD_MESSAGES,
} from '@shared/models/form-messages.constants';
import { TextFieldType } from '@shared/models/text-field-type.enum';
import { AccountService } from '@shared/services/account-service/account-service';
import { AuthLayout } from '@shared/ui/auth-layout/auth-layout';
import { FormAlert } from '@shared/ui/form-alert/form-alert';
import { PasswordField } from '@shared/ui/password-field/password-field';
import { TextField } from '@shared/ui/text-field/text-field';
import {
  applyEmailRules,
  applyNameRules,
  applyPasswordMatchRules,
  applyPasswordRules,
} from '@shared/validators/credentials.validator';
import { REGISTER_TEXT } from './models/register.constants';
import { buildRouteCommands } from '@core/routing/build-route-commands.util';

/**
 * A customer registers (pattern auth-split, DEF-UI-01): names, e-mail, a password with its live
 * requirements and strength and its confirmation; then the code from the e-mail confirms it (D-10).
 */
@Component({
  selector: 'ht-register-page',
  imports: [FormField, RouterLink, Button, AuthLayout, TextField, PasswordField, FormAlert],
  templateUrl: './register-page.html',
})
export class RegisterPage {
  private readonly account = inject(AccountService);
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);

  /** Where the visitor wanted to go: kept through the confirmation (BKG-RES-001). */
  readonly returnUrl = input<string>();

  protected readonly text = REGISTER_TEXT;
  protected readonly emailHint = EMAIL_HINT;
  protected readonly fieldType = TextFieldType;
  protected readonly route = AppRoute;
  protected readonly request = new RequestState();
  protected readonly model = signal({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  protected readonly registerForm = form(this.model, fields => {
    applyNameRules(fields.firstName, NAME_MESSAGES);
    applyNameRules(fields.lastName, LAST_NAME_MESSAGES);
    applyEmailRules(fields.email, EMAIL_MESSAGES);
    applyPasswordRules(fields.password, PASSWORD_MESSAGES);
    applyPasswordMatchRules(fields.confirmPassword, fields.password, CONFIRM_MESSAGES);
  });

  protected async register(): Promise<void> {
    await submit(this.registerForm, async () => {
      const values = this.model();
      this.request.run(
        this.account.register({
          ...values,
          firstName: values.firstName.trim(),
          lastName: values.lastName.trim(),
        }),
        {
          texts: {
            fallback: REGISTER_TEXT.failure,
            byStatus: { [HttpStatusCode.Conflict]: REGISTER_TEXT.emailTaken },
          },
          done: session => {
            this.session.start(session);
            void this.router.navigate(buildRouteCommands(AppRoute.ConfirmEmail), {
              queryParams: { returnUrl: this.returnUrl() },
            });
          },
        }
      );
      return undefined;
    });
  }
}
