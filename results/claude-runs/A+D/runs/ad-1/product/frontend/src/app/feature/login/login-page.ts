import { Component, inject, input, signal } from '@angular/core';
import { FormField, form, submit } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { Button } from 'primeng/button';
import { SessionService } from '@core/auth/session-service/session-service';
import { RequestState } from '@core/errors/request-state';
import { HttpStatusCode } from '@angular/common/http';
import { AppRoute } from '@core/routing/app-route.enum';
import {
  EMAIL_HINT,
  EMAIL_MESSAGES,
  PASSWORD_MESSAGES,
} from '@shared/models/form-messages.constants';
import { TextFieldType } from '@shared/models/text-field-type.enum';
import { AccountService } from '@shared/services/account-service/account-service';
import { AuthLayout } from '@shared/ui/auth-layout/auth-layout';
import { PasswordField } from '@shared/ui/password-field/password-field';
import { TextField } from '@shared/ui/text-field/text-field';
import { applyEmailRules, applyPasswordRules } from '@shared/validators/credentials.validator';
import { LOGIN_TEXT } from './models/login.constants';

/**
 * One sign-in page for every role (pattern auth-split): only the e-mail and the password are sent;
 * the role comes back with the session and decides where the user goes (DEF-UI-01, DEF-SEC-04).
 */
@Component({
  selector: 'ht-login-page',
  imports: [FormField, RouterLink, Button, AuthLayout, TextField, PasswordField],
  templateUrl: './login-page.html',
})
export class LoginPage {
  private readonly account = inject(AccountService);
  private readonly session = inject(SessionService);

  /** Where the visitor wanted to go (a hotel and its stay): bound from the query (FE-ROUTE-03). */
  readonly returnUrl = input<string>();

  protected readonly text = LOGIN_TEXT;
  protected readonly emailHint = EMAIL_HINT;
  protected readonly fieldType = TextFieldType;
  protected readonly route = AppRoute;
  protected readonly request = new RequestState();
  protected readonly model = signal({ email: '', password: '' });
  protected readonly loginForm = form(this.model, fields => {
    applyEmailRules(fields.email, EMAIL_MESSAGES);
    applyPasswordRules(fields.password, PASSWORD_MESSAGES);
  });

  protected async signIn(): Promise<void> {
    await submit(this.loginForm, async () => {
      this.request.run(this.account.signIn(this.model()), {
        texts: {
          fallback: LOGIN_TEXT.failure,
          serverWordsFor: [
            HttpStatusCode.Unauthorized,
            HttpStatusCode.Forbidden,
            HttpStatusCode.TooManyRequests,
          ],
        },
        done: session => {
          this.session.start(session);
          this.session.navigateToLanding(this.returnUrl());
        },
      });
      return undefined;
    });
  }
}
