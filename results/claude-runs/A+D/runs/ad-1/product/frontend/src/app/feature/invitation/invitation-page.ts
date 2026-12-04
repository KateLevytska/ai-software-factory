import { Component, inject, signal } from '@angular/core';
import { FormField, form, submit } from '@angular/forms/signals';
import { Button } from 'primeng/button';
import { SessionService } from '@core/auth/session-service/session-service';
import { RequestState } from '@core/errors/request-state';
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
import { applyCodeRules } from '@shared/validators/contact.validator';
import {
  applyEmailRules,
  applyNameRules,
  applyPasswordMatchRules,
  applyPasswordRules,
} from '@shared/validators/credentials.validator';
import { INVITATION_TEXT } from './models/invitation.constants';

/** An invited receptionist or admin sets their name and password with the code (BKG-STAFF-001, D-12). */
@Component({
  selector: 'ht-invitation-page',
  imports: [FormField, Button, AuthLayout, TextField, PasswordField, FormAlert],
  templateUrl: './invitation-page.html',
})
export class InvitationPage {
  private readonly account = inject(AccountService);
  private readonly session = inject(SessionService);

  protected readonly text = INVITATION_TEXT;
  protected readonly emailHint = EMAIL_HINT;
  protected readonly fieldType = TextFieldType;
  protected readonly request = new RequestState();
  protected readonly resendRequest = new RequestState();
  protected readonly resent = signal(false);
  protected readonly model = signal({
    email: '',
    code: '',
    firstName: '',
    lastName: '',
    password: '',
    confirmPassword: '',
  });
  protected readonly invitationForm = form(this.model, fields => {
    applyEmailRules(fields.email, EMAIL_MESSAGES);
    applyCodeRules(fields.code);
    applyNameRules(fields.firstName, NAME_MESSAGES);
    applyNameRules(fields.lastName, LAST_NAME_MESSAGES);
    applyPasswordRules(fields.password, PASSWORD_MESSAGES);
    applyPasswordMatchRules(fields.confirmPassword, fields.password, CONFIRM_MESSAGES);
  });

  protected async accept(): Promise<void> {
    await submit(this.invitationForm, async () => {
      this.request.run(this.account.acceptInvitation(this.model()), {
        texts: { fallback: INVITATION_TEXT.failure },
        done: session => {
          this.session.start(session);
          this.session.navigateToLanding();
        },
      });
      return undefined;
    });
  }

  protected sendCodeAgain(): void {
    this.resendRequest.run(this.account.sendInvitationAgain(this.model().email), {
      texts: { fallback: INVITATION_TEXT.failure },
      done: () => this.resent.set(true),
    });
  }
}
