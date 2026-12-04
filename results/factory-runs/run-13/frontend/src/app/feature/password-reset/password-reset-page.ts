import { Component, computed, inject, signal } from '@angular/core';
import { RequestState } from '@core/errors/request-state';
import { AppRoute } from '@core/routing/app-route.enum';
import type { AlertNotice } from '@shared/models/alert-notice.model';
import { AlertVariant } from '@shared/models/alert-variant.enum';
import { describeFieldRefusals } from '@shared/validators/describe-field-refusals.util';
import { AuthForm } from '@shared/ui/auth-form/auth-form';
import { AuthPage } from '@shared/ui/auth-page/auth-page';
import { Link } from '@shared/ui/link/link';
import { LinkButton } from '@shared/ui/link-button/link-button';
import { NoticeAlert } from '@shared/ui/notice-alert/notice-alert';
import { EmailStepForm } from './components/email-step-form/email-step-form';
import { ResetForm } from './components/reset-form/reset-form';
import { RESET_REFUSAL_KIND, type ResetFormModel } from './models/password-reset-form.model';
import { PasswordResetStep } from './models/password-reset-step.enum';
import {
  PASSWORD_RESET_DONE_NOTICE,
  PASSWORD_RESET_HEADINGS,
  PASSWORD_RESET_TEXT,
} from './models/password-reset.constants';
import { PasswordResetsService } from './services/password-resets-service/password-resets-service';

/**
 * The page where a person who forgot their password sets a new one (UC-6, pattern auth-split): asks
 * for a code by e-mail, then takes the code with the new password and its confirmation, and ends with
 * the way to sign in. The page goes on to the code step whatever the e-mail is, so it never says
 * whether an account exists (AC-2). Owns the requests and what they say of their failure (FE-SPLIT-01).
 */
@Component({
  selector: 'ht-password-reset-page',
  imports: [AuthForm, AuthPage, EmailStepForm, Link, LinkButton, NoticeAlert, ResetForm],
  templateUrl: './password-reset-page.html',
  host: { class: 'contents' },
})
export class PasswordResetPage {
  private readonly passwordResets = inject(PasswordResetsService);

  protected readonly text = PASSWORD_RESET_TEXT;
  protected readonly step = signal(PasswordResetStep.Email);
  protected readonly steps = PasswordResetStep;
  protected readonly signInLink = ['/', AppRoute.Login];
  protected readonly doneNotice = PASSWORD_RESET_DONE_NOTICE;
  protected readonly heading = computed(() => PASSWORD_RESET_HEADINGS[this.step()]);

  /** The e-mail the code was asked for: the second step names it and every request after the first carries it. */
  protected readonly email = signal('');
  protected readonly sending = new RequestState();
  protected readonly resending = new RequestState();
  protected readonly saving = new RequestState();
  private readonly sentEmail = signal<string | null>(null);
  private readonly sentReset = signal<ResetFormModel | null>(null);
  private readonly resentTo = signal<string | null>(null);

  private readonly emailRefusals = computed(() =>
    describeFieldRefusals(
      this.sending.error(),
      this.sentEmail() === null ? null : { email: this.sentEmail() ?? '' },
      RESET_REFUSAL_KIND
    )
  );
  protected readonly emailRefusal = computed(() => this.emailRefusals().email ?? null);
  /** A failed request that no field of the step explains says so in an alert, so a failure is never silent (FE-ERR-03). */
  protected readonly sendFailure = computed<AlertNotice | null>(() =>
    this.sending.error() !== null && this.emailRefusal() === null
      ? { title: PASSWORD_RESET_TEXT.sendFailedTitle, text: PASSWORD_RESET_TEXT.sendFailedText }
      : null
  );
  protected readonly saveRefusals = computed(() =>
    describeFieldRefusals(this.saving.error(), this.sentReset(), RESET_REFUSAL_KIND)
  );
  protected readonly saveFailure = computed<AlertNotice | null>(() =>
    this.saving.error() !== null &&
    this.sentReset() !== null &&
    Object.keys(this.saveRefusals()).length === 0
      ? { title: PASSWORD_RESET_TEXT.saveFailedTitle, text: PASSWORD_RESET_TEXT.saveFailedText }
      : null
  );
  /** What the alert over the code says: that asking for a new code failed, or that one is on its way. */
  protected readonly codeNotice = computed<AlertNotice | null>(() => {
    if (this.resending.error() !== null)
      return {
        variant: AlertVariant.Default,
        title: PASSWORD_RESET_TEXT.resendFailedTitle,
        text: PASSWORD_RESET_TEXT.resendFailedText,
      };
    const sentTo = this.resentTo();
    return sentTo === null
      ? null
      : {
          variant: AlertVariant.Info,
          title: PASSWORD_RESET_TEXT.resentTitle,
          text: PASSWORD_RESET_TEXT.resent(sentTo),
        };
  });

  protected sendCode(email: string): void {
    this.sentEmail.set(email);
    this.sending.run(this.passwordResets.sendCode(email), {
      texts: { fallback: PASSWORD_RESET_TEXT.sendFailedText },
      done: () => {
        this.email.set(email);
        this.step.set(PasswordResetStep.Code);
      },
    });
  }

  /** A new code replaces the earlier one: the refusal of the earlier one no longer applies. */
  protected sendNewCode(): void {
    this.resentTo.set(null);
    this.sentReset.set(null);
    this.resending.run(this.passwordResets.sendCode(this.email()), {
      texts: { fallback: PASSWORD_RESET_TEXT.resendFailedText },
      done: () => this.resentTo.set(this.email()),
    });
  }

  protected save(model: ResetFormModel): void {
    this.sentReset.set(model);
    this.resentTo.set(null);
    this.saving.run(this.passwordResets.reset(this.email(), model.code, model.password), {
      texts: { fallback: PASSWORD_RESET_TEXT.saveFailedText },
      done: () => this.step.set(PasswordResetStep.Done),
    });
  }
}
