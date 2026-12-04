import { Component, computed, inject, input, signal } from '@angular/core';
import { FormField, form, submit } from '@angular/forms/signals';
import { Button } from 'primeng/button';
import { SessionService } from '@core/auth/session-service/session-service';
import { RequestState } from '@core/errors/request-state';
import { AccountService } from '@shared/services/account-service/account-service';
import { ToastService } from '@shared/services/toast-service/toast-service';
import { AuthLayout } from '@shared/ui/auth-layout/auth-layout';
import { FormAlert } from '@shared/ui/form-alert/form-alert';
import { TextField } from '@shared/ui/text-field/text-field';
import { applyCodeRules } from '@shared/validators/contact.validator';
import { CONFIRM_EMAIL_TEXT } from './models/confirm-email.constants';

/** A person proves the e-mail is theirs with the code sent to it (DEF-ACC-07, D-10). */
@Component({
  selector: 'ht-confirm-email-page',
  imports: [FormField, Button, AuthLayout, TextField, FormAlert],
  templateUrl: './confirm-email-page.html',
})
export class ConfirmEmailPage {
  private readonly account = inject(AccountService);
  private readonly session = inject(SessionService);
  private readonly toast = inject(ToastService);

  readonly returnUrl = input<string>();

  protected readonly text = CONFIRM_EMAIL_TEXT;
  protected readonly email = computed(() => this.session.user()?.email ?? '');
  protected readonly request = new RequestState();
  protected readonly resendRequest = new RequestState();
  protected readonly sentTo = signal<string | null>(null);
  protected readonly model = signal({ code: '' });
  protected readonly codeForm = form(this.model, fields => applyCodeRules(fields.code));

  protected async confirm(): Promise<void> {
    await submit(this.codeForm, async () => {
      this.request.run(this.account.confirmEmail(this.model().code), {
        texts: { fallback: CONFIRM_EMAIL_TEXT.failure },
        done: me => {
          this.session.updateUser(me);
          this.toast.showSuccess(CONFIRM_EMAIL_TEXT.confirmed);
          this.session.navigateToLanding(this.returnUrl());
        },
      });
      return undefined;
    });
  }

  protected sendCodeAgain(): void {
    this.resendRequest.run(this.account.sendEmailConfirmation(), {
      texts: { fallback: CONFIRM_EMAIL_TEXT.failure },
      done: () => this.sentTo.set(this.email()),
    });
  }

  protected skip(): void {
    this.session.navigateToLanding(this.returnUrl());
  }
}
